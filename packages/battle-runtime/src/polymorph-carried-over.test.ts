// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-save-gated-shape-shift
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT
// What a creature had or did when Polymorph changed it. ASSUMPTIONS.md A221.
// RAW: .references/srd-5.2.1/spells.md, "Polymorph"; rules-glossary.md,
// "Shape-Shifting" ("any ongoing effects on you—conditions, spells, curses, and
// the like—carry over from one form to the other. You revert to your true form
// if you die.").
import {
  difficultyClass,
  Hp,
  movementFeet,
  resourceCount,
} from "@dnd/shared/types";
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";

import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
} from "./battle-play.test-support.ts";
import {
  abilityCheckFill,
  rageResource,
  readyDeclarationFillForTest,
  statBlockCatalog,
  supportedBattleUnitRef,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleWithoutEndedShapeShifts } from "./battle-reducer/spell-shape-shift.ts";
import {
  acted,
  effectKinds,
  sessionWithState,
} from "./gaseous-form.test-support.ts";
import {
  discoverBattleActs,
  type BattleCreatureState,
  type BattleGrappleLink,
  type BattleRuntimeSession,
} from "./index.ts";
import {
  creatureOf,
  formOf,
  hitWith,
  polymorphBattle,
  polymorphed,
  settled,
  untilTurnOf,
} from "./polymorph.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  legendaryActionStatBlock,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { readyTargetRayOfFrost } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const DIRE_WOLF = "stat_block_dire_wolf";
const RAT = "stat_block_rat";

const spellEnded = (session: BattleRuntimeSession) =>
  acted(session, commandAct(openedPlay(session), "endConcentration"));

/** The acting creature Readies its first attack. */
function attackReadied(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    ({ subject }) => subject.tag === "action" && subject.action === "ready",
  );
  if (act === undefined) throw new Error("Expected the Ready action.");
  const asked = begun(openedPlay(session), act);
  const hole = askedHole(asked, "readyDeclaration");
  const response = hole.responseChoices.find(({ kind }) => kind === "attack");
  if (response === undefined) throw new Error("Expected an attack to Ready.");
  return settled(
    answered(
      asked,
      readyDeclarationFillForTest(hole, "it comes near", response),
    ),
  );
}

describe("a Rage", () => {
  test("ends with the change, and doesn't come back", () => {
    const battle = untilTurnOf(
      polymorphBattle({
        targetClassLevels: [{ className: "barbarian", level: 5 }],
        targetResources: [rageResource()],
        targetUnitRefs: [supportedBattleUnitRef(rageResource().unit)],
      }),
      spellTargetId,
    );
    const rage = discoverBattleActs(battle).find(
      ({ subject }) => subject.tag === "unitFeature",
    );
    const raging = untilTurnOf(acted(battle, rage), spellCasterId);
    expect(creatureOf(raging).activeOngoingFeatureOccurrences.size).toBe(1);
    const wolf = polymorphed(raging, DIRE_WOLF);
    expect(creatureOf(wolf).activeOngoingFeatureOccurrences.size).toBe(0);
    expect(
      creatureOf(spellEnded(wolf)).activeOngoingFeatureOccurrences.size,
    ).toBe(0);
  });
});

test("a condition from another source carries over to the form and back", () => {
  const session = polymorphBattle({ targetConditions: ["poisoned"] });
  const wolf = polymorphed(session, DIRE_WOLF);
  expect(creatureOf(wolf).standaloneConditions).toEqual(
    creatureOf(session).standaloneConditions,
  );
  expect(creatureOf(spellEnded(wolf)).standaloneConditions).toEqual(
    creatureOf(session).standaloneConditions,
  );
});

describe("a held response", () => {
  const armed = { targetAttack: zeroAbilityWeaponAttack("weapon_longsword") };

  test("of an attack goes with the form that would make it", () => {
    const own = untilTurnOf(
      attackReadied(untilTurnOf(polymorphBattle(armed), spellTargetId)),
      spellCasterId,
    );
    expect(own.state.readiedResponses.size).toBe(1);
    expect(polymorphed(own, DIRE_WOLF).state.readiedResponses.size).toBe(0);

    const bite = untilTurnOf(
      attackReadied(
        untilTurnOf(
          polymorphed(polymorphBattle(armed), DIRE_WOLF),
          spellTargetId,
        ),
      ),
      spellCasterId,
    );
    expect(bite.state.readiedResponses.size).toBe(1);
    expect(spellEnded(bite).state.readiedResponses.size).toBe(0);
  });

  test("of a spell can't be released by a Beast", () => {
    const battle = polymorphBattle({
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
      targetClassLevels: [{ className: "wizard", level: 5 }],
      targetSpellcasting: wizardSpellcasting({
        cantrips: [spellRecord("ray_of_frost")],
        preparedSpells: [],
      }),
    });
    const held = untilTurnOf(
      readyTargetRayOfFrost(untilTurnOf(battle, spellTargetId), "attackHit"),
      spellCasterId,
    );
    const heldBy = (session: BattleRuntimeSession) =>
      sessionWithState(session, {
        ...session.state,
        currentTurnResources: battle.state.currentTurnResources,
      });
    const wolf = heldBy(polymorphed(held, DIRE_WOLF));
    expect(wolf.state.readiedSpells.size).toBe(1);
    // The hit opens no window, and goes on to the held spell's Concentration.
    const hit = hitWith(wolf, spellTargetId, [[1]]);
    expect(askedHole(hit, "concentrationSavingThrow")).toBeDefined();
    expect(() => hitWith(heldBy(held), spellTargetId, [[1]])).toThrow(
      "Unexpected Reaction window",
    );
  });
});

describe("a grapple", () => {
  const grappling = (grapples: readonly BattleGrappleLink[]) => {
    const battle = polymorphBattle();
    return sessionWithState(battle, { ...battle.state, grapples });
  };
  const link = {
    escapeDc: difficultyClass(12),
    reachFeet: movementFeet(5),
    hand: "left",
  } as const;

  test("that the creature holds with a hand ends", () => {
    const session = grappling([
      { ...link, grapplerId: spellTargetId, targetId: spellCasterId },
    ]);
    expect(polymorphed(session, DIRE_WOLF).state.grapples).toEqual([]);
  });

  test("that holds the creature goes on", () => {
    const session = grappling([
      { ...link, grapplerId: spellCasterId, targetId: spellTargetId },
    ]);
    expect(polymorphed(session, DIRE_WOLF).state.grapples).toHaveLength(1);
  });
});

describe("a monster", () => {
  const ogre = () =>
    polymorphBattle({
      targetStatBlock: assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_ogre"),
      ),
    });

  test("becomes the Beast, and has its own statistics back after", () => {
    const before = creatureOf(ogre());
    const wolf = polymorphed(ogre(), DIRE_WOLF);
    expect(formOf(wolf)).toBe(DIRE_WOLF);
    expect(creatureOf(wolf)).toMatchObject({
      hp: before.hp,
      maxHp: before.maxHp,
      tempHp: 22,
      origin: { mechanics: { creatureType: "giant" } },
    });
    const after = creatureOf(spellEnded(wolf));
    expect(after).toEqual({
      ...before,
      nextEffectOrdinal: after.nextEffectOrdinal,
    });
  });

  test("regains its Legendary Action uses on its turns as a Beast", () => {
    const legendary = polymorphBattle({
      targetStatBlock: legendaryActionStatBlock(),
    });
    const uses = (session: BattleRuntimeSession) => {
      const { origin } = creatureOf(session);
      return origin.kind === "statBlock"
        ? origin.execution.resourcePools.filter(
            ({ kind }) => kind === "legendaryActions",
          )
        : [];
    };
    const full = uses(legendary);
    expect(full).toMatchObject([{ usesRemaining: 1 }]);
    const spent = creatureOf(legendary);
    const { origin } = spent;
    if (origin.kind !== "statBlock") throw new Error("Expected a Stat Block.");
    const tired = () =>
      sessionWithState(legendary, {
        ...legendary.state,
        combatants: new Map(legendary.state.combatants).set(spellTargetId, {
          ...spent,
          origin: {
            ...origin,
            execution: {
              ...origin.execution,
              resourcePools: origin.execution.resourcePools.map((pool) =>
                pool.kind === "legendaryActions"
                  ? { ...pool, usesRemaining: resourceCount(0) }
                  : pool,
              ),
            },
          },
        } as BattleCreatureState),
      });
    const rat = polymorphed(tired(), RAT);
    expect(uses(spellEnded(rat))).toMatchObject([{ usesRemaining: 0 }]);
    const later = untilTurnOf(polymorphed(tired(), RAT), spellCasterId);
    expect(uses(spellEnded(later))).toEqual(full);
  });

  test("turns back when it dies, however many Temporary Hit Points it has left", () => {
    const wolf = polymorphed(ogre(), DIRE_WOLF);
    const target = creatureOf(wolf);
    if (target.origin.kind !== "statBlock")
      throw new Error("Expected a Beast.");
    const state = battleWithoutEndedShapeShifts({
      ...wolf.state,
      combatants: new Map(wolf.state.combatants).set(spellTargetId, {
        ...target,
        hp: Hp(0),
      } as BattleCreatureState),
    });
    const dead = { state };
    expect(formOf(dead)).toBe("stat_block_ogre");
    expect(creatureOf(dead)).toMatchObject({ hp: 0, tempHp: 0 });
    expect(effectKinds(state, spellTargetId)).toEqual([]);
    expect(creatureOf(dead, spellCasterId).concentration).toBeNull();
  });
});

describe("Dispel Magic", () => {
  test.each([
    { check: 13, ends: false },
    { check: 14, ends: true },
  ])(
    "against the level 4 casting, a check of $check ends it: $ends",
    ({ check, ends }) => {
      const session = untilTurnOf(
        polymorphed(
          polymorphBattle({
            preparedSpells: [
              spellRecord("polymorph"),
              spellRecord("dispel_magic"),
            ],
            spellSlots: [
              { spellLevel: 3, count: 1 },
              { spellLevel: 4, count: 1 },
            ],
          }),
          DIRE_WOLF,
        ),
        spellCasterId,
      );
      const asked = begun(
        openedPlay(session),
        spellAct({ session, spellId: "dispel_magic", slotLevel: 3 }),
      );
      const hole = askedHole(asked, "ongoingSpellTargetChoice");
      const target = { kind: "combatant", combatantId: spellTargetId } as const;
      const targeted = answered(asked, {
        kind: hole.kind,
        holeId: hole.holeId,
        value: target,
        spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
      });
      const after = settled(
        answered(
          targeted,
          abilityCheckFill(askedHole(targeted, "spellcastingAbilityCheck"), {
            total: check,
            naturalD20: 10,
          }),
        ),
      );
      expect(formOf(after)).toBe(ends ? null : DIRE_WOLF);
      expect(creatureOf(after, spellCasterId).concentration === null).toBe(
        ends,
      );
    },
  );
});
