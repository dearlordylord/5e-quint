// What the ordinary table shares with the Produce Flame replay (#1328).
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { Result } from "effect";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import { characterSpellProcedureExecution } from "./character-execution-admission.ts";
import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import { elapsedTimeTicksFromMinutes } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  Hp,
  type MovementFeet,
  abilityModifier,
  attackBonus,
  movementFeet,
  proficiencyBonus,
} from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { SpellRecord } from "@dnd/surface/surface/types";
import {
  battleAreaId,
  battleId,
  battleObjectId,
  battleTablePositionId,
  characterId,
  combatantId,
  discoverBattleActCandidates,
  initiativeScore,
  startBattle,
  type BattleAreaId,
  type BattleCreatureInit,
  type CharacterBattleCombatantInit,
  type BattleHole,
  type BattleLightEmitter,
  type BattleLightEmitterProjectionFact,
  type BattleObjectId,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import type { BattleActDiscoveryCandidate } from "./battle-state-execution.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import { battleActsWithReducerRouteEvents } from "./battle-act-composition.ts";

export const dancingLightsUnitId = "dancing_lights";

export const faerieFireUnitId = "faerie_fire";

export const featherFallUnitId = "feather_fall";

export const fogCloudUnitId = "fog_cloud";

export const greaseUnitId = "grease";

export const jumpUnitId = "jump";

export const lightUnitId = "light";

export const produceFlameUnitId = "produce_flame";

export const thunderwaveUnitId = "thunderwave";

export const starryWispUnitId = "starry_wisp";

export type Level1SpatialWitnessSelectedUnitId =
  | typeof dancingLightsUnitId
  | typeof faerieFireUnitId
  | typeof featherFallUnitId
  | typeof fogCloudUnitId
  | typeof greaseUnitId
  | typeof jumpUnitId
  | typeof lightUnitId
  | typeof produceFlameUnitId
  | typeof thunderwaveUnitId;

export type Level1SpatialWitnessCatalogSpellId =
  | Level1SpatialWitnessSelectedUnitId
  | typeof starryWispUnitId;

export type ActionSpellAct = BattleActDiscoveryCandidate & {
  readonly subject: Extract<BattleSubject, { readonly tag: "actionSpell" }>;
};

export type BonusActionSpellAct = BattleActDiscoveryCandidate & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionSpell" }
  >;
};

export type SpellLightEmitter = Extract<
  BattleLightEmitter,
  { readonly kind: "spellLightEmitter" }
>;

export const casterId = combatantId("level1-spatial-witness-caster");

export const observerId = combatantId("level1-spatial-witness-observer");

export const darkvisionWitnessRangeFeet = movementFeet(60);

export const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Level 1 spatial witness selected identity Unit catalog must build.",
  );
}

export const unitLibrary = unitCatalogResult.catalog;

export function requireElapsedMinutes(minutes: number) {
  const ticks = elapsedTimeTicksFromMinutes(minutes);
  if (Result.isFailure(ticks)) {
    throw new Error(`Expected valid elapsed minutes: ${minutes}.`);
  }
  return ticks.success;
}

export function produceFlameBattle(): BattleState {
  const produceFlame = spellRecord(produceFlameUnitId);
  const result = startBattle({
    battleId: battleId("level1-spatial-witness-selected-identity"),
    combatants: [
      spatialWitnessCreature({
        combatantId: casterId,
        displayName: "Produce Flame caster",
        initiative: 20,
        spellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "druid",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: [produceFlame],
          preparedSpells: [],
          featurePreparedSpells: [],
          spellAccesses: [],
          invocationSpellAccesses: [],
          spellbookRitualSpellAccesses: [],
          spellSlots: [],
        },
      }),
      spatialWitnessCreature({
        combatantId: observerId,
        displayName: "Produce Flame target",
        initiative: 10,
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

export function spatialWitnessCreature(input: {
  readonly combatantId: CombatantId;
  readonly displayName: string;
  readonly initiative: number;
  readonly spellcasting?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["spellcasting"];
}): BattleCreatureInit {
  return {
    combatantId: input.combatantId,
    displayName: input.displayName,
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`${input.combatantId}-character`),
      characterUnitRefs: [],
      classLevels: [
        {
          className:
            input.spellcasting?.spellcastingSource.tag === "classSpellcasting"
              ? input.spellcasting.spellcastingSource.className
              : "wizard",
          level: 1,
        },
      ],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics(),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(12),
      maxHp: Hp(12),
      tempHp: Hp(0),
      selectedLoadout: {},
      attack: null,
      unarmedStrike: {
        kind: "unarmedStrike",
        effect: {
          kind: "damage",
          damage: { kind: "base", damageType: "bludgeoning", flat: 1 },
        },
        attackAbility: "str",
        attackAbilityModifier: abilityModifier(0),
        attackBonus: attackBonus(2),
        damageAbilityModifier: abilityModifier(0),
      },
      ...(input.spellcasting === undefined
        ? {}
        : { spellcasting: input.spellcasting }),
    },
  };
}

export function spellRecord(
  spellUnitId: Level1SpatialWitnessCatalogSpellId,
): SpellRecord {
  const unit = unitLibrary.requireUnit(spellUnitId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected SRD catalog unit ${spellUnitId} to be a Spell.`);
  }
  return unit;
}

export function spellProcedureForAct(
  state: BattleState,
  act: BattleActDiscoveryCandidate,
) {
  if (
    act.subject.tag !== "actionSpell" &&
    act.subject.tag !== "bonusActionSpell"
  ) {
    return undefined;
  }
  const actor = state.combatants.get(act.subject.actorId);
  return actor?.origin.kind === "character"
    ? characterSpellProcedureExecution(
        actor.origin.execution,
        act.subject.procedureRef,
      )
    : undefined;
}

export function discoverRoutedBattleActCandidates(
  state: BattleState,
): readonly BattleActDiscoveryCandidate[] {
  return battleActsWithReducerRouteEvents(
    state,
    discoverBattleActCandidates(state),
  );
}

export function produceFlameHeldLightAct(
  state: BattleState,
): BonusActionSpellAct {
  const act = discoverRoutedBattleActCandidates(state).find(
    (candidate): candidate is BonusActionSpellAct =>
      candidate.subject.tag === "bonusActionSpell" &&
      spellProcedureForAct(state, candidate)?.procedure === "heldLight",
  );
  if (act === undefined) {
    throw new Error("Expected Produce Flame held-light Bonus Action spell.");
  }
  return act;
}

export function requireHole<K extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: K }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
}

export function requireResultHole<K extends BattleHole["kind"]>(
  result: BattleResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  if (result.tag === "invalid") {
    throw new Error(result.message);
  }
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected ${kind} hole, got ${result.tag}.`);
  }
  return requireHole(battleResolutionHolesForTest(result), kind);
}

export function resolveEndTurn(
  state: BattleState,
  actorId: CombatantId,
  label: string,
): BattleState {
  const result = resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "endTurn",
    },
    fills: [],
  });
  if (result.tag !== "resolved") {
    throw new Error(`Expected ${label} End Turn to resolve.`);
  }
  return result.state;
}

export function staleProjectionFact(
  fact: BattleLightEmitterProjectionFact,
): BattleLightEmitterProjectionFact {
  switch (fact.kind) {
    case "combatant":
      return { ...fact, combatantId: combatantId("level1-stale-combatant") };
    case "object":
      return { ...fact, objectId: battleObjectId("level1-stale-object") };
    case "movableLight":
      return {
        ...fact,
        positionId: battleTablePositionId("level1-stale-position"),
      };
    case "area":
      return { ...fact, areaId: battleAreaId("level1-stale-area") };
  }
}

// A point at that distance from the light that is attached to the creature,
// object or point. None when no light is attached there.
export function projectionFactsAt(
  emitters: readonly BattleLightEmitter[],
  attachedId: CombatantId | BattleObjectId | BattleAreaId,
  distanceFeet: MovementFeet,
  opaqueCover = false,
): readonly BattleLightEmitterProjectionFact[] {
  return emitters.flatMap(
    (emitter): readonly BattleLightEmitterProjectionFact[] => {
      if (emitter.kind !== "spellLightEmitter") return [];
      const { attachment } = emitter;
      if (
        attachment.kind === "combatant" &&
        attachment.combatantId === attachedId
      ) {
        return [{ ...attachment, distanceFeet }];
      }
      if (attachment.kind === "area" && attachment.areaId === attachedId) {
        return [{ ...attachment, distanceFeet }];
      }
      return attachment.kind === "object" && attachment.objectId === attachedId
        ? [{ ...attachment, distanceFeet, opaqueCover }]
        : [];
    },
  );
}

export function saveGatedTargetProjectedCreatureCount(
  state: BattleState,
): number {
  return [...state.combatants.values()].reduce(
    (count, combatant) =>
      count +
      combatant.activeEffects.filter(
        (effect) =>
          effect.kind === "saveGatedTargetProjection" &&
          effect.sourceCombatantId === casterId,
      ).length,
    0,
  );
}

export function saveGatedTargetProjectedObjectCount(
  state: BattleState,
): number {
  return state.objectOutlines.filter(
    (outline) =>
      outline.kind === "saveGatedTargetProjectionObject" &&
      outline.sourceCombatantId === casterId,
  ).length;
}
