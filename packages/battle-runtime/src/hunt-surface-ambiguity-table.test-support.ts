// The scenes of docs/design/battle-execution/experiments/counterexamples/surface-ambiguity:
// what the players say to each question, on top of the hunt's table.
import { statBlockId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Schema } from "effect";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleAreaId,
  battleLineDirectionId,
  battleTablePositionId,
} from "./identity.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterAttackSubjectForTest,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  spellTargetAllocationFill,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { SpellRecordSchema } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import {
  A,
  B,
  C,
  damageFacts,
  huntTable,
  person,
  spells,
  type HuntTable,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleSpellAreaChoice,
  CombatantId,
} from "./index.ts";
import { callLightningCloudFill } from "./call-lightning.test-support.ts";
import {
  knownWillingSpellTargetFill,
  persistentAreaSaveDamageAreaFill,
  POINT_IN_PLAIN_VIEW,
  savingThrowOutcomeFill,
  spellManufacturedMetalObjectTargetFill,
  spellTargetFill,
  spellTargetListFill,
  teleportDestinationFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

type Hole<Kind extends BattleHole["kind"]> = Extract<
  BattleHole,
  { readonly kind: Kind }
>;
export type TargetHole = Hole<
  "targetChoice" | "spellTargetList" | "spellTargetAllocation"
>;

/**
 * The spells of levels 1 to 5 that need sight of their target. The first ones
 * say nothing of it to the table, by record and by question.
 */
export const NOT_ASKED = [
  "animal_friendship",
  "bane",
  "charm_person",
  "dissonant_whispers",
  "healing_word",
  "hex",
  "hideous_laughter",
  "hunters_mark",
  "sacred_flame",
  "vicious_mockery",
  "blindness_deafness",
  "enthrall",
  "hold_person",
  "mind_spike",
  "mass_healing_word",
] as const;
export const ASKED = [
  "command",
  "magic_missile",
  "enlarge_reduce",
  "levitate",
  "phantasmal_force",
  "suggestion",
  "haste",
] as const;

/**
 * C acts first and hides B from A, or leaves both as they are. Then A has the
 * spell to cast at B.
 */
export function sightBattle(
  spellId: string,
  how: "plain" | "target Invisible" | "caster Blinded",
  caster: Traits = casting(spellRecord(spellId)),
): HuntTable {
  const target =
    spellId === "animal_friendship"
      ? statBlockCreatureInit({
          combatantId: B,
          initiative: 20,
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_wolf"),
          ),
        })
      : person(B, 20, 40);
  const t = huntTable(
    startBattleSessionRight({
      battleId: battleId("hunt"),
      combatants: [
        person(C, 40, 40, spells(["invisibility", "blindness_deafness"], 2)),
        person(A, 30, 40, caster),
        target,
      ],
    }),
    false,
  );
  if (how === "target Invisible") castAt(t, C, "invisibility", B);
  if (how === "caster Blinded") castAt(t, C, "blindness_deafness", A);
  t.endTurn(C);
  return t;
}

/**
 * Why the battle refuses the space, point or object that the caster of
 * sightBattle picks, or null. The table says that it sees it.
 */
export function pickRefusal(
  spellId: "misty_step" | "heat_metal" | "call_lightning",
  how: "plain" | "caster Blinded",
): string | null {
  const t = sightBattle(spellId, how);
  t.cast(spellId);
  const { holes, replaySubject: subject } = t.holes();
  const [hole] = holes;
  const fill = ((): BattleFill => {
    if (hole.kind === "teleportDestination")
      return teleportDestinationFill({ hole });
    if (hole.kind === "objectTargetChoice")
      return spellManufacturedMetalObjectTargetFill({
        hole,
        spellId,
        casterId: A,
      });
    if (hole.kind === "spellAreaChoice")
      return callLightningCloudFill(hole, AREA);
    throw new Error(`${spellId} asks ${t.asks()}.`);
  })();
  return t.refusal({ kind: "ordinarySubject", subject, fills: [fill] });
}

/** Whether the question tells the table that the caster must see the target. */
export const asksAboutSight = (hole: TargetHole): boolean =>
  hole.spellTargetSpatialFactRequest?.visibility === "requiresSight" ||
  ("targetSightRequest" in hole && hole.targetSightRequest !== undefined);

/**
 * The record with Surface's word for a target that the caster must see. words.ts
 * of the experiment shows that Surface accepts each of them.
 */
export function withSightWord(spell: SpellRecord): SpellRecord {
  const changed = structuredClone(spell);
  const { mechanics } = changed;
  const phase =
    mechanics.family === "activation" ? mechanics.phases[0] : undefined;
  if (
    phase?.kind !== "save_gate" ||
    phase.attachment.kind !== "hole" ||
    phase.attachment.value.kind !== "target"
  )
    throw new Error("Expected a save of chosen targets.");
  const { selection } = phase.attachment.value;
  Object.assign(selection, {
    // Surface takes the word for one target only beside the kind of target.
    ...(selection.mode === "one" ? { targetKinds: ["creature"] } : {}),
    visibility: "caster_can_see",
  });
  return changed;
}

/** The record with Surface's word for whose attack a roll mode concerns. */
export function withRollMode(
  spell: SpellRecord,
  affects: "self_roll" | "rolls_against_self",
): SpellRecord {
  const changed = JSON.parse(
    JSON.stringify(spell).replace(
      '"kind":"modify_roll_advantage"',
      `"kind":"modify_roll_advantage","affects":"${affects}"`,
    ),
  );
  return Schema.decodeUnknownSync(SpellRecordSchema)(changed, {
    onExcessProperty: "error",
  });
}

/** The question of a casting that names its creatures. */
export function targetHole(t: HuntTable): TargetHole {
  const [hole] = t.holes().holes;
  if (
    hole.kind !== "targetChoice" &&
    hole.kind !== "spellTargetList" &&
    hole.kind !== "spellTargetAllocation"
  )
    throw new Error(`Expected a question about targets, got ${t.asks()}.`);
  return hole;
}

/** Names the creature, and says of it only what the question asks. */
export function names(
  hole: TargetHole,
  casterId: CombatantId,
  targetId: CombatantId,
): BattleFill {
  if (hole.kind === "spellTargetAllocation")
    return spellTargetAllocationFill(
      hole,
      [{ targetId, count: hole.allocationCount }],
      casterId,
    );
  if (hole.kind === "spellTargetList")
    return spellTargetListFill(hole, casterId, "", [targetId]);
  const fill = hole.spellTargetSpatialFactRequest?.requiresKnownWillingTarget
    ? knownWillingSpellTargetFill(hole, "", casterId, targetId)
    : spellTargetFill(hole, "", casterId, targetId);
  return {
    ...fill,
    spatialFacts: [...(fill.spatialFacts ?? []), ...damageFacts(hole)],
  };
}

/**
 * Casts at one creature, which fails or makes its save if it has one, up to the
 * question that `until` names.
 */
export function castAt(
  t: HuntTable,
  casterId: CombatantId,
  spellId: string,
  targetId: CombatantId,
  {
    withstands = false,
    dice = [] as readonly (readonly number[])[],
    until = "nothing",
  } = {},
) {
  t.cast(spellId);
  t.answer(names(targetHole(t), casterId, targetId));
  for (
    let step = 0;
    step < 8 && t.asks() !== "nothing" && !t.asks().startsWith(until);
    step += 1
  ) {
    const [hole] = t.holes().holes;
    if (hole.kind === "savingThrowOutcome") saves(t, targetId, withstands);
    else if (hole.kind === "rolledDice")
      t.answer(damageRollFillWithGroups(hole, dice));
    else if (hole.kind === "conditionChoice")
      t.answer({ kind: hole.kind, holeId: hole.holeId, value: "blinded" });
    else if (hole.kind === "abilityChoice")
      t.answer({ kind: hole.kind, holeId: hole.holeId, value: "str" });
    else if (hole.kind === "attackRoll") t.roll(25);
    else throw new Error(`${spellId} asks ${t.asks()}.`);
  }
}

export function saves(t: HuntTable, id: CombatantId, succeeded: boolean) {
  const hole = t.hole("savingThrowOutcome");
  const facts = damageFacts(hole);
  t.answer({
    ...savingThrowOutcomeFill(hole, [
      succeeded
        ? { targetId: id, succeeded, naturalD20: 18 }
        : { targetId: id, succeeded, naturalD20: 2 },
    ]),
    ...(facts.length === 0 ? {} : { spatialFacts: facts }),
  });
}

type RollMode = "normal" | "advantage" | "disadvantage";
/**
 * A character's attack: the mode of its roll, and what it asks after it. A miss
 * leaves nothing to ask. Each die of the damage shows its highest number, and
 * a creature that concentrates keeps it.
 */
export function attacks(
  t: HuntTable,
  attackerId: CombatantId,
  weapon: string,
  targetId: CombatantId,
  result: "hits" | "misses" | "crits" = "misses",
) {
  t.begin(characterAttackSubjectForTest(t.state(), attackerId, weapon));
  const target = t.hole("targetChoice");
  t.answer(
    attackTargetFill(
      target,
      attackerId,
      targetId,
      undefined,
      damageFacts(target),
      movementFeet(5),
    ),
  );
  return rolls(t, result);
}

/** The attack roll that is asked now, and the damage. */
export function rolls(t: HuntTable, result: "hits" | "misses" | "crits") {
  const roll = t.hole("attackRoll");
  const mode: RollMode = roll.rollMode ?? "normal";
  const [total, naturalD20] = {
    hits: [25, 15],
    misses: [2, 2],
    crits: [30, 20],
  }[result] as [number, number];
  t.answer(
    attackRollFill(roll, {
      total,
      naturalD20,
      ...(roll.rollMode === undefined ? {} : { rollMode: roll.rollMode }),
    }),
  );
  /** The dice of each damage question, as in `2d8+1d4`. */
  const damage: string[] = [];
  /** The DC of each Concentration save. */
  const concentration: number[] = [];
  for (let step = 0; step < 8 && t.asks() !== "nothing"; step += 1) {
    const [hole] = t.holes().holes;
    if (hole.kind === "rolledDice") {
      if (!("damageDice" in hole)) throw new Error(JSON.stringify(hole));
      const { groups } = hole.damageDice;
      damage.push(
        groups.map(({ dice, dieSize }) => `${dice}d${dieSize}`).join("+"),
      );
      t.answer(
        damageRollFillWithGroups(
          hole,
          groups.map(({ dice, dieSize }) =>
            Array.from({ length: Number(dice) }, () => Number(dieSize)),
          ),
        ),
      );
    } else if (hole.kind === "attackDamageDisposition")
      t.answer(attackDamageDispositionFill(hole, { kind: "ordinaryDamage" }));
    else if (hole.kind === "concentrationSavingThrow") {
      concentration.push(Number(hole.dc));
      t.answer(concentrationSavingThrowFill(hole, true));
    } else
      throw new Error(`The attack asks ${t.asks()}: ${JSON.stringify(hole)}`);
  }
  return { mode, damage, concentration };
}

/** A caster with slots of the one level. */
export const casts: (...args: Parameters<typeof spells>) => Traits = spells;

/** A caster of this very record, with a slot for it. */
export const casting = (spell: SpellRecord): Traits => {
  const { level } = spell.mechanics;
  return {
    spellcasting: wizardSpellcasting({
      cantrips: level === 0 ? [spell] : [],
      preparedSpells: level === 0 ? [] : [spell],
      spellSlots: [{ spellLevel: level === 0 ? 1 : level, count: 2 }],
    }),
  };
};

/** Casts an area over one creature, which fails or makes its save. */
export function castOver(
  t: HuntTable,
  casterId: CombatantId,
  spellId: string,
  targetId: CombatantId,
  succeeded: boolean,
  dice: readonly (readonly number[])[] = [],
) {
  t.cast(spellId);
  for (let step = 0; step < 6 && t.asks() !== "nothing"; step += 1) {
    const [hole] = t.holes().holes;
    if (hole.kind === "spellAreaChoice")
      t.answer(
        hole.requiresCasterSight === true
          ? callLightningCloudFill(hole, AREA)
          : persistentAreaSaveDamageAreaFill(hole, AREA),
      );
    else if (hole.kind === "savingThrowOutcome")
      t.answer(areaSave(hole, casterId, targetId, succeeded));
    else if (hole.kind === "rolledDice")
      t.answer(damageRollFillWithGroups(hole, dice));
    else throw new Error(`${spellId} asks ${t.asks()}.`);
  }
}
export const AREA = battleAreaId("surface-ambiguity-area");

export function areaSave(
  hole: Hole<"savingThrowOutcome">,
  casterId: CombatantId,
  targetId: CombatantId,
  succeeded: boolean,
): BattleFill {
  const kind =
    "areaInput" in hole && hole.areaInput !== undefined
      ? hole.areaInput.kind
      : undefined;
  const common = { originAnchorId: casterId, affectedTargetIds: [targetId] };
  const outcomes = [{ targetId, succeeded, withoutRoll: true as const }];
  const area = ((): BattleSpellAreaChoice => {
    if (kind === "persistentAreaSaveConditionArea")
      return { ...common, kind, areaId: AREA };
    if (kind === "saveGatedTargetProjectionArea")
      return { ...common, kind, affectedObjectIds: [] };
    if (kind === "visiblePointSphereArea")
      return { ...common, kind, casterSightFacts: POINT_IN_PLAIN_VIEW };
    if (kind === "pointOriginSphereObjectDamageArea")
      return {
        kind,
        originAnchor: { kind: "combatant", combatantId: casterId },
        affectedTargetIds: [targetId],
        nonmagicalUnattendedObjectDamageFacts: [],
      };
    if (kind === "directionalPersistentAreaArea")
      return {
        ...common,
        kind,
        areaId: AREA,
        directionId: battleLineDirectionId("north"),
        creaturePushes: succeeded
          ? []
          : [
              {
                targetId,
                disposition: {
                  kind: "pushed",
                  distanceFeet: movementFeet(15),
                  destinationId: battleTablePositionId("pushed"),
                  provokesOpportunityAttacks: false,
                },
              },
            ],
      };
    return common;
  })();
  return { kind: hole.kind, holeId: hole.holeId, value: { area, outcomes } };
}

export const concentrates = (t: HuntTable, id: CombatantId) =>
  t.creature(id).concentration !== null;
