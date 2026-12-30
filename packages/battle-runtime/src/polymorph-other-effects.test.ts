// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-save-gated-shape-shift
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT
// A creature that Polymorph changed, among the other things a battle holds:
// other spells, holds, features, and creatures that come and go. ASSUMPTIONS.md
// A221.
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  playedThrough,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  damageRollFillWithGroups,
  statBlockCatalog,
  supportedBattleUnitRef,
  rageResource,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { offered } from "./mounted-combat.test-support.ts";
import { creatureReturnedToTrueForm } from "./active-effect/assumed-form.ts";
import { applyTemporaryHitPoints } from "./battle-reducer/damage-apply.ts";
import { heldCreaturesSharingDamage } from "./battle-reducer/monster-holds.ts";
import { characterUnitProcedureBindings } from "./character-execution-queries.ts";
import {
  assumeRidingHorse,
  druidId,
  initialRuntimeState,
  opponentId,
} from "./druid-wild-shape-form-lifecycle.test-support.ts";
import {
  acted,
  effectKinds,
  sessionWithState,
} from "./gaseous-form.test-support.ts";
import {
  addBattleRuntimeCombatant,
  battleAreaId,
  discoverBattleActs,
  removeBattleRuntimeCombatants,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  type BattleRuntimeCommand,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  catalogStatBlocks,
  creatureOf,
  formOf,
  hitWith,
  polymorphBattle,
  polymorphBystanderId,
  polymorphCast,
  polymorphed,
  polymorphSave,
  settled,
  untilTurnOf,
} from "./polymorph.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  characterCreature,
  requireHole,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  bonusSpellAct,
  flamingSphereAreaFill,
  knownWillingSpellTargetFill,
  moonbeamAreaFill,
  moonbeamRepositionMovementFill,
  savingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const DEER = "stat_block_deer";
const DIRE_WOLF = "stat_block_dire_wolf";
const GIANT_CRAB = "stat_block_giant_crab";
const RAT = "stat_block_rat";

const reopened = (session: BattleRuntimeSession) =>
  Result.isSuccess(
    restoreBattleRuntimeContinuation(
      structuredClone(
        Result.getOrThrow(retainBattleRuntimeContinuation(session, null)),
      ),
    ),
  );

const without = (session: BattleRuntimeSession, id: CombatantId) =>
  Result.getOrThrow(
    removeBattleRuntimeCombatants({ session, combatantIds: [id] }),
  );

const withCombatants = (
  session: BattleRuntimeSession,
  change: (state: BattleState) => BattleState,
) => sessionWithState(session, change(session.state));

const polymorphCaster = (
  combatantId: CombatantId,
  initiative: number,
  spell: { readonly id: string; readonly level: 2 | 4 } = {
    id: "polymorph",
    level: 4,
  },
) =>
  characterCreature({
    combatantId,
    displayName: "Second Wizard",
    initiative,
    classLevels: [{ className: "wizard", level: 7 }],
    spellcasting: {
      ...wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord(spell.id)],
        spellSlots: [{ spellLevel: spell.level, count: 1 }],
      }),
      shapeShiftStatBlocks: catalogStatBlocks,
    },
  });

const joined = (
  session: BattleRuntimeSession,
  combatant: ReturnType<typeof polymorphCaster>,
) => Result.getOrThrow(addBattleRuntimeCombatant({ session, combatant }));

describe("a creature that leaves the battle", () => {
  test("ends the forms its spell gave", () => {
    const wolf = polymorphed(
      polymorphBattle({ extraTargetIds: [polymorphBystanderId] }),
      DIRE_WOLF,
    );
    const left = without(wolf, spellCasterId);
    expect(formOf(left)).toBeNull();
    expect(creatureOf(left)).toMatchObject({ hp: 40, tempHp: 0 });
    expect(creatureOf(left).trueForm).toBeUndefined();
    expect(reopened(left)).toBe(true);
  });

  test("takes along the grapple of a Beast's own attack", () => {
    const battle = polymorphBattle({ extraTargetIds: [polymorphBystanderId] });
    const crab = untilTurnOf(polymorphed(battle, GIANT_CRAB), spellTargetId);
    const holding = settled(hitWith(crab, polymorphBystanderId, [[1]]));
    expect(holding.state.grapples).toHaveLength(1);
    const left = without(holding, spellCasterId);
    expect(formOf(left)).toBeNull();
    expect(left.state.grapples).toEqual([]);
    expect(reopened(left)).toBe(true);
  });

  test("takes its form along when it is the Beast", () => {
    const wolf = polymorphed(
      polymorphBattle({ extraTargetIds: [polymorphBystanderId] }),
      DIRE_WOLF,
    );
    expect(reopened(without(wolf, spellTargetId))).toBe(true);
  });
});

test("another caster's form replaces the first, whose casting is over", () => {
  const second = joined(
    polymorphed(polymorphBattle(), RAT),
    polymorphCaster(polymorphBystanderId, 15),
  );
  const turn = untilTurnOf(second, polymorphBystanderId);
  const wolf = polymorphed(
    turn,
    DIRE_WOLF,
    spellTargetId,
    polymorphBystanderId,
  );
  expect(formOf(wolf)).toBe(DIRE_WOLF);
  expect(creatureOf(wolf, spellCasterId).concentration).toBeNull();
  expect(creatureOf(wolf, polymorphBystanderId).concentration).not.toBeNull();
  expect(reopened(wolf)).toBe(true);
});

test("a Druid in Wild Shape becomes the Beast, and then itself, not the first form", () => {
  const horse = assumeRidingHorse(initialRuntimeState()).battle;
  const turn = untilTurnOf(
    joined(horse, polymorphCaster(polymorphBystanderId, 15)),
    polymorphBystanderId,
  );
  expect(effectKinds(turn.state, druidId)).toEqual(["druidWildShapeForm"]);
  const rat = polymorphed(turn, RAT, druidId, polymorphBystanderId);
  expect(formOf(rat, druidId)).toBe(RAT);
  expect(effectKinds(rat.state, druidId)).toEqual(["spellShapeShiftedForm"]);
  const back = without(rat, polymorphBystanderId);
  expect(effectKinds(back.state, druidId)).toEqual([]);
  expect(creatureOf(back, druidId)).toMatchObject({
    size: "medium",
    origin: { kind: "character" },
  });
  expect(creatureOf(back, opponentId).trueForm).toBeUndefined();
});

describe("a spell from before", () => {
  test("Haste leaves its lethargy on the Beast, in a battle that can be reopened", () => {
    const session = polymorphBattle({
      preparedSpells: [spellRecord("polymorph"), spellRecord("haste")],
      spellSlots: [
        { spellLevel: 3, count: 1 },
        { spellLevel: 4, count: 1 },
      ],
    });
    const asked = begun(
      openedPlay(session),
      spellAct({ session, spellId: "haste", slotLevel: 3 }),
    );
    const hasted = settled(
      answered(
        asked,
        knownWillingSpellTargetFill(
          askedHole(asked, "targetChoice"),
          "haste",
          spellCasterId,
          spellTargetId,
        ),
      ),
    );
    const wolf = polymorphed(untilTurnOf(hasted, spellCasterId), DIRE_WOLF);
    expect(effectKinds(wolf.state, spellTargetId)).toContain("speedModifier");
    expect(reopened(wolf)).toBe(true);
  });

  test("a light that the Beast made in its true form can be dispelled", () => {
    const battle = polymorphBattle({
      preparedSpells: [spellRecord("polymorph"), spellRecord("dispel_magic")],
      spellSlots: [
        { spellLevel: 3, count: 1 },
        { spellLevel: 4, count: 1 },
      ],
      targetClassLevels: [{ className: "wizard", level: 5 }],
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("daylight")],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
    });
    const turn = untilTurnOf(battle, spellTargetId);
    const casting = begun(
      openedPlay(turn),
      spellAct({ session: turn, spellId: "daylight", slotLevel: 3 }),
    );
    const lit = settled(
      answered(casting, {
        kind: "spellAreaChoice",
        holeId: askedHole(casting, "spellAreaChoice").holeId,
        value: {
          kind: "sunlightArea",
          origin: { kind: "point", areaId: battleAreaId("sunlight") },
          spellCreatedDarknessOverlaps: [],
        },
      }),
    );
    const [light] = lit.state.lightEmitters;
    if (light?.kind !== "spellLightEmitter") throw new Error("Expected light.");
    const wolf = untilTurnOf(
      polymorphed(untilTurnOf(lit, spellCasterId), DIRE_WOLF),
      spellCasterId,
    );
    const dispelling = begun(
      openedPlay(wolf),
      spellAct({ session: wolf, spellId: "dispel_magic", slotLevel: 3 }),
    );
    const { kind, holeId, targetSpatialFactRequest } = askedHole(
      dispelling,
      "ongoingSpellTargetChoice",
    );
    const target = {
      kind: "magicalEffect",
      effect: { kind: "spellLightEmitter", effectRef: light.effectRef },
    } as const;
    const dark = settled(
      answered(dispelling, {
        kind,
        holeId,
        value: target,
        spatialFacts: [{ ...targetSpatialFactRequest, target }],
      }),
    );
    expect(dark.state.lightEmitters).toEqual([]);
    expect(formOf(dark)).toBe(DIRE_WOLF);
  });
});

function command(
  session: BattleRuntimeSession,
  name: BattleRuntimeCommand,
): BattlePlay {
  const act = commandAct(openedPlay(session), name);
  if (act === undefined) throw new Error(`Expected to be offered ${name}.`);
  return begun(openedPlay(session), act);
}

/** The acting creature has cast Moonbeam at a point. */
function withMoonbeam(session: BattleRuntimeSession): BattleRuntimeSession {
  const asked = begun(
    openedPlay(session),
    spellAct({ session, spellId: "moonbeam", slotLevel: 2 }),
  );
  return settled(
    answered(asked, moonbeamAreaFill(askedHole(asked, "spellAreaChoice"))),
  );
}

// spells.md, "Moonbeam": "it reverts to its true form and can't shape-shift
// until it leaves the Cylinder".
test("a creature whose form a Moonbeam's own damage ended can't take another until it leaves", () => {
  const lit = withMoonbeam(
    untilTurnOf(
      joined(
        polymorphBattle(),
        polymorphCaster(polymorphBystanderId, 15, { id: "moonbeam", level: 2 }),
      ),
      polymorphBystanderId,
    ),
  );
  const rat = untilTurnOf(
    polymorphed(untilTurnOf(lit, spellCasterId), RAT),
    spellTargetId,
  );
  const save = command(rat, "movableZoneSave");
  const failed = answered(
    save,
    savingThrowOutcomeFill(askedHole(save, "savingThrowOutcome"), [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true },
    ]),
  );
  const struck = settled(
    answered(
      failed,
      damageRollFillWithGroups(askedHole(failed, "rolledDice"), [[4, 5]]),
    ),
  );
  expect(formOf(struck)).toBeNull();
  // The Rat's one Temporary Hit Point takes 1 of the 9.
  expect(creatureOf(struck)).toMatchObject({ hp: 32, tempHp: 0 });

  const turn = untilTurnOf(struck, spellCasterId);
  const cast = polymorphCast(turn);
  const held = settled(answered(cast, polymorphSave(cast, false)));
  expect(formOf(held)).toBeNull();

  const back = untilTurnOf(held, spellTargetId);
  const left = settled(command(back, "persistentAreaSaveDamageExit"));
  expect(formOf(polymorphed(untilTurnOf(left, spellCasterId), RAT))).toBe(RAT);
});

describe("a Beast's own spell from before", () => {
  const casting = (spellId: string) =>
    untilTurnOf(
      polymorphBattle({
        targetClassLevels: [{ className: "wizard", level: 5 }],
        targetSpellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord(spellId)],
          spellSlots: [{ spellLevel: 2, count: 1 }],
        }),
      }),
      spellTargetId,
    );
  const asWolf = (cast: BattleRuntimeSession) =>
    untilTurnOf(
      polymorphed(untilTurnOf(cast, spellCasterId), DIRE_WOLF),
      spellTargetId,
    );

  // spells.md, "Polymorph": "it can't speak or cast spells". Moving the beam
  // casts nothing.
  test("lets it move the Moonbeam", () => {
    const wolf = asWolf(withMoonbeam(casting("moonbeam")));
    const asked = command(wolf, "movableZoneReposition");
    const moved = settled(
      answered(
        asked,
        moonbeamRepositionMovementFill(
          askedHole(asked, "movableZoneRepositionMovement"),
        ),
      ),
    );
    expect(formOf(moved)).toBe(DIRE_WOLF);
    expect(
      commandAct(openedPlay(moved), "movableZoneReposition"),
    ).toBeUndefined();
    expect(effectKinds(moved.state, spellTargetId)).toContain(
      "persistentAreaSaveDamage",
    );
  });

  test("lets it ram with the Flaming Sphere", () => {
    const session = casting("flaming_sphere");
    const asked = begun(
      openedPlay(session),
      spellAct({ session, spellId: "flaming_sphere", slotLevel: 2 }),
    );
    const wolf = asWolf(
      settled(
        answered(
          asked,
          flamingSphereAreaFill(askedHole(asked, "spellAreaChoice")),
        ),
      ),
    );
    expect(commandAct(openedPlay(wolf), "movableZoneRam")).toBeDefined();
  });

  test("gives it no later attack with Flame Blade", () => {
    const session = casting("flame_blade");
    const attacks = (battle: BattleRuntimeSession) =>
      discoverBattleActs(battle).some(
        ({ subject }) => subject.tag === "actionSpell",
      );
    const blade = settled(
      begun(
        openedPlay(session),
        bonusSpellAct({ session, spellId: "flame_blade" }),
      ),
    );
    expect(attacks(blade)).toBe(true);
    const wolf = asWolf(blade);
    expect(effectKinds(wolf.state, spellTargetId)).toHaveLength(2);
    expect(attacks(wolf)).toBe(false);
  });
});

test("an effect of the creature's own class features ends for good", () => {
  const battle = polymorphBattle({
    targetClassLevels: [{ className: "barbarian", level: 5 }],
    targetResources: [rageResource()],
    targetUnitRefs: [supportedBattleUnitRef(rageResource().unit)],
  });
  const { origin } = creatureOf(battle);
  if (origin.kind !== "character") throw new Error("Expected a character.");
  const [feature] = characterUnitProcedureBindings(origin.execution);
  if (feature === undefined) throw new Error("Expected a class feature.");
  const sensing = withCombatants(battle, (state) =>
    battleStateWithAllocatedEffectForTest({
      state,
      ownerId: spellTargetId,
      effect: {
        kind: "paladinDivineSense",
        sourceProcedureRef: feature.procedureRef,
        sourceCombatantId: spellTargetId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
      },
    }),
  );
  expect(effectKinds(sensing.state, spellTargetId)).toEqual([
    "paladinDivineSense",
  ]);
  const wolf = polymorphed(sensing, DIRE_WOLF);
  expect(effectKinds(wolf.state, spellTargetId)).toEqual([
    "spellShapeShiftedForm",
  ]);
  const back = acted(wolf, commandAct(openedPlay(wolf), "endConcentration"));
  expect(effectKinds(back.state, spellTargetId)).toEqual([]);
});

test("a monster that becomes a Beast lets go of the creature it attached itself to", () => {
  const cloaker = untilTurnOf(
    polymorphBattle({
      targetStatBlock: assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_cloaker"),
      ),
      extraTargetIds: [polymorphBystanderId],
      extraTargetHp: 200,
      extraTargetMaxHp: 200,
    }),
    spellTargetId,
  );
  const attached = settled(hitWith(cloaker, polymorphBystanderId, [[1, 1, 1]]));
  expect(heldCreaturesSharingDamage(attached.state, spellTargetId)).toEqual([
    polymorphBystanderId,
  ]);
  const rat = polymorphed(untilTurnOf(attached, spellCasterId), RAT);
  expect(effectKinds(rat.state, polymorphBystanderId)).toEqual([]);
  expect(heldCreaturesSharingDamage(rat.state, spellTargetId)).toEqual([]);
});

test("a Beast isn't offered a grapple, as in Wild Shape", () => {
  const offersGrapple = (session: BattleRuntimeSession) =>
    discoverBattleActs(session).some(
      ({ subject }) => subject.tag === "action" && subject.action === "grapple",
    );
  const battle = polymorphBattle();
  expect(offersGrapple(untilTurnOf(battle, spellTargetId))).toBe(true);
  const wolf = untilTurnOf(polymorphed(battle, DIRE_WOLF), spellTargetId);
  expect(offersGrapple(wolf)).toBe(false);
});

// Heroism gives a caster of level 1 with this ability 3 at the start of a turn.
test.each([
  ["more than the form's", RAT, 1],
  ["as many as the form's", "stat_block_jackal", 3],
  ["fewer than the form's", DEER, 4],
])(
  "Temporary Hit Points that replace the form's stay when the spell ends: %s",
  (_name, form, formHas) => {
    const battle = polymorphBattle({
      extraTargetIds: [polymorphBystanderId],
      extraTargetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord("heroism")],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      }),
    });
    const beast = untilTurnOf(polymorphed(battle, form), polymorphBystanderId);
    const heroic = settled(
      playedThrough(
        openedPlay(beast),
        spellAct({ session: beast, spellId: "heroism" }),
        (hole) =>
          knownWillingSpellTargetFill(
            requireHole([hole], "targetChoice"),
            "heroism",
            polymorphBystanderId,
            spellTargetId,
          ),
      ),
    );
    const casters = openedPlay(untilTurnOf(heroic, spellCasterId));
    expect(creatureOf(casters.session)).toMatchObject({ tempHp: formHas });
    const asked = begun(casters, offered(casters, "endTurn"));
    const { kind, holeId } = askedHole(asked, "temporaryHitPointChoice");
    const chosen = settled(
      answered(asked, { kind, holeId, value: "replaceWithGranted" }),
    );
    expect(formOf(chosen)).toBe(form);
    const later = untilTurnOf(chosen, spellCasterId);
    const back = acted(
      later,
      commandAct(openedPlay(later), "endConcentration"),
    );
    expect(formOf(back)).toBeNull();
    expect(creatureOf(back)).toMatchObject({ hp: 40, tempHp: 3 });
  },
);

test.each([
  ["more", 10, 10],
  ["fewer", 1, 0],
])(
  "a gift of %s Temporary Hit Points than the form's, which nobody is asked about",
  (_name, amount, left) => {
    const deer = polymorphed(polymorphBattle(), DEER);
    const gifted = applyTemporaryHitPoints(creatureOf(deer), amount);
    expect(gifted.tempHp).toBe(Math.max(4, amount));
    expect(creatureReturnedToTrueForm(gifted).tempHp).toBe(left);
  },
);

describe("the hit that ends the form", () => {
  const armed = { attack: zeroAbilityWeaponAttack("weapon_longsword") };
  const asksToConcentrate = ({ pending }: BattlePlay) =>
    pending?.holes.some(({ kind }) => kind === "concentrationSavingThrow") ??
    false;

  test("asks no Concentration save for a Polymorph that is over with it", () => {
    const rat = polymorphed(
      polymorphBattle({
        targetAttack: armed.attack,
      }),
      RAT,
      spellCasterId,
    );
    const turn = untilTurnOf(rat, spellTargetId);
    const hit = hitWith(turn, spellCasterId, [[8]]);
    expect(asksToConcentrate(hit)).toBe(false);
    const back = settled(hit);
    expect(formOf(back, spellCasterId)).toBeNull();
    expect(creatureOf(back, spellCasterId)).toMatchObject({
      concentration: null,
      tempHp: 0,
    });
  });

  test("asks the creature in its true form, with Eldritch Mind, for the save of its own spell", () => {
    const session = polymorphBattle({
      ...armed,
      targetClassLevels: [{ className: "wizard", level: 5 }],
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("haste")],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
    });
    const target = creatureOf(session);
    if (target.origin.kind !== "character")
      throw new Error("Expected a character.");
    const { origin } = target;
    const { procedureRef } = spellAct({
      session: untilTurnOf(session, spellTargetId),
      spellId: "haste",
      slotLevel: 3,
    }).subject;
    const concentrating = withCombatants(session, (state) => ({
      ...state,
      combatants: new Map(state.combatants).set(spellTargetId, {
        ...target,
        origin: { ...origin, invocationFeatures: [{ tag: "eldritchMind" }] },
        concentration: {
          effectKind: "spellEffect",
          sourceProcedureRef: procedureRef,
        },
      }),
    }));
    const rat = polymorphed(concentrating, RAT);
    expect(creatureOf(rat).tempHp).toBe(1);
    const hit = hitWith(untilTurnOf(rat, spellCasterId), spellTargetId, [[8]]);
    expect(askedHole(hit, "concentrationSavingThrow").rollMode).toBe(
      "advantage",
    );
  });

  test("leaves the save to the Beast while the form lasts", () => {
    const wolf = polymorphed(
      polymorphBattle({ targetAttack: armed.attack }),
      DIRE_WOLF,
      spellCasterId,
    );
    const turn = untilTurnOf(wolf, spellTargetId);
    expect(asksToConcentrate(hitWith(turn, spellCasterId, [[8]]))).toBe(true);
  });
});
