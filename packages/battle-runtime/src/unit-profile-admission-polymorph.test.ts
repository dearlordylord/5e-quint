// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-POLYMORPH polymorph
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-save-gated-shape-shift
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT
// RAW: .references/srd-5.2.1/spells.md, "Polymorph".
import { statBlockId } from "@dnd/shared/game-facts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { Hp, resourceCount, spellSlotLevel } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { addMovablePersistentAreaShapeShiftSuppression } from "./battle-reducer/spells-active-effects.ts";
import { admittedSpellActs } from "./battle-reducer/spells-profiles.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  tryAnswer,
} from "./battle-play.test-support.ts";
import {
  concentrationSavingThrowFill,
  statBlockCatalog,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  effectKinds,
  acted,
  sessionWithState,
  turnEnded,
  withMistCloudForm,
} from "./gaseous-form.test-support.ts";
import {
  discoverBattleActs,
  type BattleCreatureState,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";
import {
  catalogStatBlocks,
  creatureOf,
  formChoice,
  formOf,
  hitWith,
  POLYMORPH,
  polymorphBattle,
  polymorphCast,
  polymorphed,
  polymorphSave,
  settled,
  untilTurnOf,
} from "./polymorph.test-support.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { zeroAbilityWeaponAttack } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  maybeSpellAct,
  moonbeamAreaFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const RAT = "stat_block_rat";
const DIRE_WOLF = "stat_block_dire_wolf";
const BROWN_BEAR = "stat_block_brown_bear";

const statBlock = (id: string) =>
  assertStatBlockForTest(statBlockCatalog, statBlockId(id));

/** The Beasts of the SRD with a Challenge Rating up to this one. */
const beastsUpTo = (limit: number) =>
  catalogStatBlocks
    .filter(
      (record) =>
        record.statBlock.creatureType === "beast" &&
        typeof record.challengeRating === "number" &&
        record.challengeRating <= limit &&
        // Its Speed is the GM's to settle, so no battle can run it.
        record.id !== "stat_block_swarm_of_insects",
    )
    .map(({ id }) => id);

function offeredForms(session: BattleRuntimeSession, targetId?: CombatantId) {
  const cast = polymorphCast(session, targetId);
  const failed = answered(cast, polymorphSave(cast, false, targetId));
  return askedHole(failed, "spellShapeShiftFormChoice").choices.map(
    (choice) => choice.statBlockId,
  );
}

const concentrates = (session: BattleRuntimeSession) =>
  creatureOf(session, spellCasterId).concentration !== null;

describe("casting Polymorph", () => {
  test("needs the Stat Blocks of the Beasts", () => {
    const session = polymorphBattle({ casterShapeShiftStatBlocks: [] });
    expect(maybeSpellAct({ session, spellId: POLYMORPH })).toBeUndefined();
  });

  test("isn't offered from a held item yet, whatever else its holder prepares", () => {
    const session = polymorphBattle();
    const spellcasting =
      session.context.characters.get(
        spellCasterId,
      )?.spellcastingPresentationSource;
    if (spellcasting === undefined) throw new Error("Expected the wizard.");
    const castings = (heldItem: boolean) => {
      const acts = admittedSpellActs(
        creatureOf(session, spellCasterId),
        session.state,
        {
          ...spellcasting,
          preparedSpells: spellcasting.preparedSpells.map((spell) => ({
            ...spell,
            ...(heldItem
              ? {
                  heldItemCastOptions: [
                    {
                      castLevel: spellSlotLevel(4),
                      chargeCost: resourceCount(1),
                    },
                  ],
                }
              : {}),
          })),
        },
        true,
      );
      return acts.tag === "admitted" ? acts.invocations.length : "rejected";
    };
    expect(castings(false)).toBe(1);
    expect(castings(true)).toBe(0);
  });

  test("asks for a creature the caster can see within 60 feet, then for its Wisdom save", () => {
    const session = polymorphBattle();
    const [target, ...others] = spellAct({
      session,
      spellId: POLYMORPH,
    }).initialHoles;
    expect(others).toEqual([]);
    expect(target).toMatchObject({
      kind: "targetChoice",
      spellTargetSpatialFactRequest: {
        rangeFeet: 60,
        visibility: "requiresSight",
      },
    });
    const save = askedHole(polymorphCast(session), "savingThrowOutcome");
    expect(save).toMatchObject({ ability: "wis" });
  });

  test("a target that saves keeps its form, and the slot is spent", () => {
    const cast = polymorphCast(polymorphBattle());
    const saved = settled(answered(cast, polymorphSave(cast, true)));
    expect(formOf(saved)).toBeNull();
    expect(concentrates(saved)).toBe(false);
    expect(maybeSpellAct({ session: saved, spellId: POLYMORPH })).toBe(
      undefined,
    );
  });

  test("a target that fails can become any Beast up to its level, and no other", () => {
    const cast = polymorphCast(polymorphBattle());
    const failed = answered(cast, polymorphSave(cast, false));
    expect(
      askedHole(failed, "spellShapeShiftFormChoice").choices.map(
        (choice) => choice.statBlockId,
      ),
    ).toEqual(beastsUpTo(5));
    for (const refused of [
      "stat_block_mammoth",
      "stat_block_wolf_of_no_catalog",
      "stat_block_ogre",
    ]) {
      expect(tryAnswer(failed, formChoice(failed, refused))).toMatchObject({
        tag: "refused",
        message: "Beast form choice must be one of the forms the spell offers.",
      });
    }
  });

  test.each([
    {
      target: "a character by its whole level",
      input: {
        targetClassLevels: [
          { className: "fighter", level: 1 },
          { className: "rogue", level: 1 },
        ],
      },
      limit: 2,
    },
    {
      target: "a monster by its Challenge Rating",
      input: { targetStatBlock: statBlock("stat_block_goblin_warrior") },
      limit: 0.25,
    },
    {
      target: "a monster of Challenge Rating 0",
      input: { targetStatBlock: statBlock("stat_block_awakened_shrub") },
      limit: 0,
    },
  ] as const)("limits the form of $target", ({ input, limit }) => {
    expect(offeredForms(polymorphBattle(input))).toEqual(beastsUpTo(limit));
  });

  /** The target can't shape-shift in this creature's Moonbeam. */
  function targetInMoonbeamOf(owner: CombatantId): BattleRuntimeSession {
    const moonbeam = spellRecord("moonbeam");
    const battle = polymorphBattle(
      owner === spellCasterId
        ? {
            preparedSpells: [spellRecord(POLYMORPH), moonbeam],
            spellSlots: [
              { spellLevel: 2, count: 1 },
              { spellLevel: 4, count: 1 },
            ],
          }
        : {
            targetClassLevels: [{ className: "wizard", level: 5 }],
            targetSpellcasting: wizardSpellcasting({
              preparedSpells: [moonbeam],
              spellSlots: [{ spellLevel: 2, count: 1 }],
            }),
          },
    );
    const casting =
      owner === spellCasterId ? battle : untilTurnOf(battle, owner);
    const asked = begun(
      openedPlay(casting),
      spellAct({ session: casting, spellId: moonbeam.id, slotLevel: 2 }),
    );
    const lit = settled(
      answered(asked, moonbeamAreaFill(askedHole(asked, "spellAreaChoice"))),
    );
    const [area] = creatureOf(lit, owner).activeEffects;
    if (area?.kind !== "persistentAreaSaveDamage")
      throw new Error("Expected Moonbeam.");
    return untilTurnOf(
      sessionWithState(
        lit,
        addMovablePersistentAreaShapeShiftSuppression(
          lit.state,
          spellTargetId,
          area,
        ),
      ),
      spellCasterId,
    );
  }

  test("gives no form to a creature that an effect keeps from shape-shifting, and asks for none", () => {
    const cast = polymorphCast(targetInMoonbeamOf(spellTargetId));
    const failed = settled(answered(cast, polymorphSave(cast, false)));
    expect(formOf(failed)).toBeNull();
    expect(concentrates(failed)).toBe(false);
  });

  test("changes a creature that only the caster's own Moonbeam kept from it, since that ends", () => {
    const wolf = polymorphed(targetInMoonbeamOf(spellCasterId), DIRE_WOLF);
    expect(formOf(wolf)).toBe(DIRE_WOLF);
    expect(effectKinds(wolf.state, spellCasterId)).toEqual([]);
  });
});

describe("a creature in the form", () => {
  test("has the Beast's statistics and its own Hit Points and creature type", () => {
    const before = creatureOf(polymorphBattle());
    const session = polymorphed(polymorphBattle(), DIRE_WOLF);
    const wolf = creatureOf(session);
    expect(formOf(session)).toBe(DIRE_WOLF);
    expect(wolf).toMatchObject({
      size: "large",
      armorClass: { base: { kind: "stat_block", ac: 14 } },
      hp: 40,
      maxHp: 40,
      tempHp: 22,
      origin: { mechanics: { creatureType: "humanoid" } },
    });
    expect(before.size).toBe("medium");
    expect(concentrates(session)).toBe(true);
  });

  test("acts as the Beast, and casts nothing", () => {
    const targetSpells = {
      targetClassLevels: [{ className: "wizard", level: 5 }],
      targetSpellcasting: wizardSpellcasting({
        cantrips: [spellRecord("ray_of_frost")],
        preparedSpells: [spellRecord("magic_missile")],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      }),
      targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
    } as const;
    const spellsOn = (session: BattleRuntimeSession) =>
      discoverBattleActs(untilTurnOf(session, spellTargetId)).filter(
        (act) => battleActSpellPresentation(act) !== undefined,
      ).length;
    expect(spellsOn(polymorphBattle(targetSpells))).toBeGreaterThan(0);
    const session = polymorphed(polymorphBattle(targetSpells), DIRE_WOLF);
    expect(spellsOn(session)).toBe(0);
    const bite = hitWith(untilTurnOf(session, spellTargetId), spellCasterId, [
      [8],
    ]);
    // Dire Wolf's Bite: 1d10 + 3 Piercing damage. It can also end the spell.
    const concentration = askedHole(bite, "concentrationSavingThrow");
    const after = settled(
      answered(bite, concentrationSavingThrowFill(concentration, false)),
    );
    expect(creatureOf(after, spellCasterId).hp).toBe(40 - 8 - 3);
    expect(formOf(after)).toBeNull();
  });
});

describe("the Temporary Hit Points of the form", () => {
  const RAT_HIT_POINTS = 1;
  const armedCaster = {
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
  };

  test("absorb damage while any are left", () => {
    const wolf = polymorphed(polymorphBattle(armedCaster), DIRE_WOLF);
    const hit = settled(
      hitWith(untilTurnOf(wolf, spellCasterId), spellTargetId, [[8]]),
    );
    expect(creatureOf(hit)).toMatchObject({ hp: 40, tempHp: 22 - 8 });
    expect(formOf(hit)).toBe(DIRE_WOLF);
  });

  test.each([
    { roll: 1, hp: 40 },
    { roll: 8, hp: 40 - (8 - RAT_HIT_POINTS) },
  ])(
    "once a hit of $roll takes the last of them, the spell ends and the rest falls on the target",
    ({ roll, hp }) => {
      const rat = polymorphed(polymorphBattle(armedCaster), RAT);
      const back = settled(
        hitWith(untilTurnOf(rat, spellCasterId), spellTargetId, [[roll]]),
      );
      expect(creatureOf(back)).toMatchObject({ hp, tempHp: 0, size: "medium" });
      expect(formOf(back)).toBeNull();
      expect(concentrates(back)).toBe(false);
    },
  );

  test("vanish when the spell ends, but those the target already had stay", () => {
    const withOwn = (temporaryHitPoints: number) => {
      const battle = polymorphBattle();
      const target = creatureOf(battle);
      return polymorphed(
        sessionWithState(battle, {
          ...battle.state,
          combatants: new Map(battle.state.combatants).set(spellTargetId, {
            ...target,
            tempHp: Hp(temporaryHitPoints),
          }),
        }),
        DIRE_WOLF,
      );
    };
    const ended = (session: BattleRuntimeSession) =>
      acted(session, commandAct(openedPlay(session), "endConcentration"));

    const fewer = withOwn(5);
    expect(creatureOf(fewer).tempHp).toBe(22);
    expect(creatureOf(ended(fewer))).toMatchObject({ tempHp: 0, hp: 40 });
    const more = withOwn(30);
    expect(creatureOf(more).tempHp).toBe(30);
    expect(creatureOf(ended(more))).toMatchObject({ tempHp: 30, hp: 40 });
    expect(formOf(ended(more))).toBeNull();
  });
});

describe("the form ends", () => {
  test("after an hour of Concentration", () => {
    const wolf = polymorphed(polymorphBattle(), DIRE_WOLF);
    const { concentration } = creatureOf(wolf, spellCasterId);
    expect(concentration).not.toBeNull();
    expect(creatureOf(wolf).activeEffects).toMatchObject([
      { expiresAt: { kind: "concentration", durationTicks: 600 } },
    ]);
    // The last round of the hour.
    const lastRound = sessionWithState(wolf, {
      ...wolf.state,
      combatants: new Map(
        [...wolf.state.combatants].map(([id, creature]) => [
          id,
          {
            ...creature,
            activeEffects: creature.activeEffects.map((effect) =>
              effect.kind === "spellShapeShiftedForm"
                ? {
                    ...effect,
                    expiresAt: {
                      ...effect.expiresAt,
                      durationTicks: elapsedTimeTicks(1),
                    },
                  }
                : effect,
            ),
          } as BattleCreatureState,
        ]),
      ),
    });
    expect(formOf(turnEnded(lastRound))).toBe(DIRE_WOLF);
    const over = untilTurnOf(lastRound, spellCasterId);
    expect(formOf(over)).toBeNull();
    expect(creatureOf(over).tempHp).toBe(0);
    expect(concentrates(over)).toBe(false);
  });

  test("when another casting gives the creature a new one", () => {
    const bear = polymorphed(
      untilTurnOf(polymorphed(polymorphBattle(), RAT), spellCasterId),
      BROWN_BEAR,
    );
    expect(formOf(bear)).toBe(BROWN_BEAR);
    expect(creatureOf(bear)).toMatchObject({ hp: 40, tempHp: 22 });
    expect(effectKinds(bear.state, spellTargetId)).toEqual([
      "spellShapeShiftedForm",
    ]);
    const ended = acted(bear, commandAct(openedPlay(bear), "endConcentration"));
    expect(formOf(ended)).toBeNull();
    expect(creatureOf(ended)).toMatchObject({ size: "medium", tempHp: 0 });
  });

  test("the new form replaces a cloud's", () => {
    const battle = polymorphBattle();
    const wolf = polymorphed(
      sessionWithState(battle, withMistCloudForm(battle.state, spellTargetId)),
      DIRE_WOLF,
    );
    expect(effectKinds(wolf.state, spellTargetId)).toEqual([
      "spellShapeShiftedForm",
    ]);
  });
});

describe("a caster that turns itself into a Beast", () => {
  test("pays, concentrates on, can end the spell, and casts nothing else", () => {
    const session = polymorphed(
      polymorphBattle({
        preparedSpells: [spellRecord(POLYMORPH), spellRecord("magic_missile")],
      }),
      BROWN_BEAR,
      spellCasterId,
    );
    expect(formOf(session, spellCasterId)).toBe(BROWN_BEAR);
    expect(concentrates(session)).toBe(true);
    const later = untilTurnOf(session, spellCasterId);
    expect(maybeSpellAct({ session: later, spellId: "magic_missile" })).toBe(
      undefined,
    );
    const back = acted(
      later,
      commandAct(openedPlay(later), "endConcentration"),
    );
    expect(formOf(back, spellCasterId)).toBeNull();
    expect(
      spellAct({ session: back, spellId: POLYMORPH }).subject,
    ).toBeDefined();
    const { origin } = creatureOf(back, spellCasterId);
    if (origin.kind !== "character") throw new Error("Expected the wizard.");
    expect(origin.spellcasting?.spellSlots).toMatchObject([
      { spellLevel: 4, count: 3, expended: 1 },
    ]);
  });
});
