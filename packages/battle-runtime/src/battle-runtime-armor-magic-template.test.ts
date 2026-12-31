// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.ARMOR_MAGIC_TEMPLATE
// KERNEL-COVERAGE: parity-witness BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.armor-burden-relief-template
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.critical-hit-suppression-template
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.initiative-perception-advantage-template
// RAW: .references/srd-5.2.1/magic-items.md, "Adamantine Armor" ("While you're
// wearing it, any Critical Hit against you becomes a normal hit") and "Mithral
// Armor" ("If the armor normally imposes Disadvantage on Dexterity (Stealth)
// checks or has a Strength requirement, the mithral version of the armor
// doesn't") and "Sentinel Shield" ("While holding this Shield, you have
// Advantage on Initiative rolls and Wisdom (Perception) checks"); equipment.md,
// "Strength" and "Stealth"; rules-glossary.md, "Passive Perception" ("If the
// creature has Advantage on such checks, increase the score by 5. If the
// creature has Disadvantage on them, decrease the score by 5").
import { abilityScore, movementFeet } from "@dnd/shared/types";
import { unitId } from "@dnd/shared/game-facts";
import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import type {
  ArmorMagic,
  HeldArmorMagic,
} from "@dnd/shared-algebras/armor-magic-algebra";
import { describe, expect, test } from "vitest";

import { combatantPerceptionCommunicationProjection } from "./creature-perception-communication.ts";
import { battleStateWithGroundObjects } from "./battle-reducer/battle-object-lifecycle.ts";
import { requiredInitiativeRollModeForCombatant } from "./battle-reducer/api-lifecycle.ts";
import { abilityCheckRollModeContributions } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  battleId,
  battleObjectId,
  battleResolutionHolesForTest,
  battleTablePositionId,
  cantripSpellInvocationRef,
  characterSeed,
  combatantId,
  endTurn,
  fighterAttackSubject,
  fighterId,
  findAct,
  goblinAttackSubject,
  heavyArmorClassState,
  hidePrerequisites,
  magicSubject,
  requireCharacterSpellProcedureRefForTest,
  requireNeedsHoles,
  requireResolved,
  resolveBattleSubject,
  resolveReadySpellForTest,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testCharacterD20Statistics,
  wizardId,
  wizardSpellcasting,
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const wearerId = combatantId("chain-mail-wearer");

const adamantine: ArmorMagic = {
  kind: "criticalHitSuppressionTemplate",
  templateUnitId: unitId("magic_item_adamantine_armor"),
  variantId: "magic_item_adamantine_armor",
};
const mithral: ArmorMagic = {
  kind: "burdenReliefTemplate",
  templateUnitId: unitId("magic_item_mithral_armor"),
  variantId: "magic_item_mithral_armor",
};
const plusTwo: ArmorMagic = {
  kind: "bonusTemplate",
  templateUnitId: unitId("magic_item_armor_1_2_or_3"),
  variantId: "magic_item_armor_plus_2",
  bonus: 2,
};

type ChainMail = {
  readonly magic?: ArmorMagic;
  /** The armor is the character's, but isn't on it. */
  readonly worn?: false;
};

/** Chain Mail needs Strength 13 and gives Disadvantage on Stealth checks. */
function chainMail({ magic, worn }: ChainMail) {
  return {
    armorClass:
      worn === false
        ? defaultArmorClassState()
        : { ...heavyArmorClassState(), rightHandUse: "free" as const },
    selectedLoadout: {
      armor: {
        itemId: battleObjectId("armor:armor_chain_mail"),
        unitId: unitId("armor_chain_mail"),
        strengthRequirement: abilityScore(13),
        stealthDisadvantage: true as const,
        ...(magic === undefined ? {} : { magic }),
      },
    },
  };
}

function attackedWearerSession(
  armor: ChainMail,
  condition?: "paralyzed" | "unconscious",
) {
  return startBattleSessionRight({
    battleId: battleId("armor-magic-template"),
    combatants: [
      characterSeed({ initiative: 20 }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 15,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [
            spellRecord("ray_of_frost"),
            spellRecord("eldritch_blast"),
          ],
          preparedSpells: [
            spellRecord("ice_knife"),
            spellRecord("chromatic_orb"),
          ],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
      characterSeed({
        combatantId: wearerId,
        displayName: "Wearer",
        initiative: 10,
        attack: null,
        currentHp: 40,
        maxHp: 40,
        ...(condition !== undefined ? { conditions: [condition] } : {}),
        ...chainMail(armor),
      }),
      statBlockCreatureInit({ initiative: 5 }),
    ],
  });
}

/** Hits the wearer and reads from the damage roll whether it's critical. */
function hitIsCritical(
  state: BattleState,
  subject: BattleSubject,
  roll: Parameters<typeof attackRollFill>[1],
): boolean {
  const fills: BattleFill[] = [];
  for (;;) {
    const hole = battleResolutionHolesForTest(
      requireNeedsHoles(resolveBattleSubject({ state, subject, fills })),
    ).find((candidate) =>
      fills.every((fill) => fill.holeId !== candidate.holeId),
    );
    if (hole === undefined) throw new Error("Expected a hole to fill.");
    if (hole.kind === "rolledDice" && "critical" in hole) return hole.critical;
    fills.push(attackFill(hole, roll));
  }
}

function attackFill(
  hole: BattleHole,
  roll: Parameters<typeof attackRollFill>[1],
): BattleFill {
  if (hole.kind === "targetChoice") {
    const fill = targetFill(hole, wearerId);
    return {
      ...fill,
      spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
        fact.kind === "spellTarget" || fact.kind === "attackTargetDistance"
          ? { ...fact, distanceFeet: movementFeet(5) }
          : fact,
      ),
    };
  }
  if (hole.kind === "attackRoll") return attackRollFill(hole, roll);
  if (hole.kind === "damageTypeChoice")
    return { kind: "damageTypeChoice", holeId: hole.holeId, value: "fire" };
  throw new Error(`Unexpected ${hole.kind} hole.`);
}

// A natural 20 hits whatever its total is, so each attack still hits.
const natural20 = { total: 5, naturalD20: 20 };

type AttackRoute = {
  readonly route: string;
  readonly attack: (
    armor: ChainMail,
    condition?: "paralyzed" | "unconscious",
  ) => {
    readonly state: BattleState;
    readonly subject: BattleSubject;
  };
};

function castAtWearer(spellId: string): AttackRoute["attack"] {
  return (armor, condition) => {
    const session = attackedWearerSession(armor, condition);
    const { state } = requireResolved(
      endTurn({ state: session.state, actorId: fighterId }),
    );
    return {
      state,
      subject: findAct(
        battleRuntimeSessionForTest({ ...session, state }),
        magicSubject(spellId),
      ).subject,
    };
  };
}

const attackRoutes: readonly AttackRoute[] = [
  {
    route: "a weapon attack",
    attack: (armor, condition) => {
      const { state } = attackedWearerSession(armor, condition);
      return { state, subject: fighterAttackSubject(state) };
    },
  },
  {
    route: "a Stat Block attack",
    attack: (armor, condition) => {
      const state = [fighterId, wizardId, wearerId].reduce(
        (current, actorId) =>
          requireResolved(endTurn({ state: current, actorId })).state,
        attackedWearerSession(armor, condition).state,
      );
      return { state, subject: goblinAttackSubject(state, "Scimitar") };
    },
  },
  { route: "a spell's one attack", attack: castAtWearer("ray_of_frost") },
  { route: "a spell's beams", attack: castAtWearer("eldritch_blast") },
  { route: "a spell attack that bursts", attack: castAtWearer("ice_knife") },
  { route: "a leaping spell attack", attack: castAtWearer("chromatic_orb") },
  {
    route: "a Readied spell's attack",
    attack: (armor, condition) => {
      const session = attackedWearerSession(armor, condition);
      const wizardTurn = requireResolved(
        endTurn({ state: session.state, actorId: fighterId }),
      );
      const readied = requireResolved(
        resolveReadySpellForTest({
          state: wizardTurn.state,
          actorId: wizardId,
          procedureRef: requireCharacterSpellProcedureRefForTest(
            session,
            wizardId,
            cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
          ),
          trigger: "saveFailed",
        }),
      );
      const { state } = requireResolved(
        endTurn({ state: readied.state, actorId: wizardId }),
      );
      const held = state.readiedSpells.get(wizardId);
      if (held === undefined) throw new Error("Expected a held spell.");
      return {
        state,
        subject: {
          tag: "runtimeCommand",
          actorId: wearerId,
          command: "releaseReadiedSpell",
          readiedSpellCasterId: wizardId,
          procedureRef: held.procedureRef,
        },
      };
    },
  },
];

describe("Adamantine Armor in Battle", () => {
  test.each(attackRoutes)(
    "a natural 20 with $route is a normal hit on its wearer",
    ({ attack }) => {
      const critical = (armor: ChainMail) => {
        const { state, subject } = attack(armor);
        return hitIsCritical(state, subject, natural20);
      };
      expect(critical({ magic: adamantine })).toBe(false);
      expect(critical({})).toBe(true);
      expect(critical({ magic: adamantine, worn: false })).toBe(true);
    },
  );

  describe.each(["paralyzed", "unconscious"] as const)(
    "a %s wearer",
    (condition) => {
      test.each(attackRoutes)(
        "a hit within 5 feet with $route is critical only without Adamantine",
        ({ attack }) => {
          const critical = (armor: ChainMail) => {
            const { state, subject } = attack(armor, condition);
            return hitIsCritical(state, subject, {
              total: 25,
              naturalD20: 13,
              rollMode: "advantage",
            });
          };
          expect(critical({})).toBe(true);
          expect(critical({ magic: adamantine })).toBe(false);
        },
      );
    },
  );
});

function wearerBattle(armor: ChainMail): BattleState {
  return startBattleSessionRight({
    battleId: battleId("armor-magic-template-burdens"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: null,
        d20Statistics: testCharacterD20Statistics({ str: 10 }),
        ...chainMail(armor),
      }),
    ],
    hidePrerequisites: hidePrerequisites([
      [fighterId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
    ]),
  }).state;
}

describe("worn armor's burdens and Mithral Armor in Battle", () => {
  function hideRollMode(armor: ChainMail) {
    const state = wearerBattle(armor);
    const hole = battleResolutionHolesForTest(
      requireNeedsHoles(
        resolveBattleSubject({
          state,
          subject: { tag: "action", actorId: fighterId, action: "hide" },
          fills: [],
        }),
      ),
    ).find(({ kind }) => kind === "abilityCheck");
    if (hole?.kind !== "abilityCheck")
      throw new Error("Expected the Hide action's Stealth check.");
    return hole.rollMode;
  }

  test("Chain Mail gives Disadvantage on Stealth checks while worn, and Mithral doesn't", () => {
    expect(hideRollMode({})).toBe("disadvantage");
    expect(hideRollMode({ magic: plusTwo })).toBe("disadvantage");
    expect(hideRollMode({ magic: mithral })).toBeUndefined();
    expect(hideRollMode({ worn: false })).toBeUndefined();
  });

  test("armor reaches Dexterity (Stealth) checks only", () => {
    const state = wearerBattle({});
    expect(
      abilityCheckRollModeContributions(state, fighterId, {
        ability: "dex",
        skill: "stealth",
      }),
    ).toEqual([{ source: "wornArmor", mode: "disadvantage" }]);
    expect(
      abilityCheckRollModeContributions(state, fighterId, {
        ability: "dex",
        skill: "acrobatics",
      }),
    ).toEqual([]);
    expect(
      abilityCheckRollModeContributions(state, fighterId, {
        ability: "str",
        skill: "stealth",
      }),
    ).toEqual([]);
  });

  test("Mithral lifts the Strength requirement and other magic doesn't", () => {
    const walkFeet = (armor: ChainMail) => {
      const state = wearerBattle(armor);
      return effectiveWalkSpeed(state, requireCombatant(state, fighterId));
    };
    expect(walkFeet({})).toBe(20);
    expect(walkFeet({ magic: adamantine })).toBe(20);
    expect(walkFeet({ magic: mithral })).toBe(30);
  });
});

describe("the Sentinel Shield in Battle", () => {
  const sentinel: HeldArmorMagic = {
    kind: "initiativePerceptionAdvantageTemplate",
    templateUnitId: unitId("magic_item_sentinel_shield"),
    variantId: "magic_item_sentinel_shield",
  };
  const shieldId = battleObjectId("shield:equipment_shield");

  function holderSession(
    options: {
      readonly magic?: HeldArmorMagic;
      readonly conditions?: readonly ["poisoned"];
    } = {},
  ) {
    return startBattleSessionRight({
      battleId: battleId("sentinel-shield"),
      combatants: [
        characterSeed({
          initiative: 20,
          attack: null,
          // No training with Shields: only a bonus to Armor Class asks for it.
          armorClass: { ...defaultArmorClassState(), leftHandUse: "shield" },
          ...(options.conditions === undefined
            ? {}
            : { conditions: options.conditions }),
          selectedLoadout: {
            shield: {
              itemId: shieldId,
              unitId: unitId("equipment_shield"),
              ...(options.magic === undefined ? {} : { magic: options.magic }),
            },
          },
        }),
      ],
    });
  }

  function withDroppedShield(state: BattleState): BattleState {
    const placed = battleStateWithGroundObjects(state, [
      {
        actorId: fighterId,
        objectId: shieldId,
        positionId: battleTablePositionId("shield-ground"),
        source: { kind: "attackWeaponChange" },
      },
    ]);
    if (placed.tag !== "applied") throw new Error("Expected a fallen Shield.");
    return placed.state;
  }

  const contributionsTo = (
    state: BattleState,
    check: Parameters<typeof abilityCheckRollModeContributions>[2],
  ) => abilityCheckRollModeContributions(state, fighterId, check);
  const perception = { ability: "wis", skill: "perception" } as const;
  const heldShield = [{ source: "heldShield", mode: "advantage" }];

  test("gives Advantage on Wisdom (Perception) checks and no other", () => {
    const { state } = holderSession({ magic: sentinel });
    expect(contributionsTo(state, perception)).toEqual(heldShield);
    for (const other of [
      { ability: "wis", skill: "insight" },
      { ability: "int", skill: "perception" },
      { ability: "wis" },
    ] as const)
      expect(contributionsTo(state, other)).toEqual([]);
  });

  test("gives Advantage on Initiative, which Poisoned cancels", () => {
    const initiative = (...options: Parameters<typeof holderSession>) =>
      requiredInitiativeRollModeForCombatant(
        holderSession(...options).state,
        fighterId,
      );
    expect(initiative()).toBeUndefined();
    expect(initiative({ magic: sentinel })).toBe("advantage");
    expect(initiative({ magic: sentinel, conditions: ["poisoned"] })).toBe(
      "normal",
    );
  });

  test("does nothing once the Shield is dropped", () => {
    const dropped = withDroppedShield(holderSession({ magic: sentinel }).state);
    expect(contributionsTo(dropped, perception)).toEqual([]);
    expect(
      requiredInitiativeRollModeForCombatant(dropped, fighterId),
    ).toBeUndefined();
  });

  test("raises Passive Perception by 5, as Poisoned lowers it by 5", () => {
    const passivePerception = (
      ...options: Parameters<typeof holderSession>
    ) => {
      const { state, context } = holderSession(...options);
      return combatantPerceptionCommunicationProjection(
        state,
        requireCombatant(state, fighterId),
        context,
      ).passivePerception;
    };
    const own = passivePerception();
    expect(passivePerception({ magic: sentinel })).toBe(own + 5);
    expect(passivePerception({ conditions: ["poisoned"] })).toBe(own - 5);
    expect(
      passivePerception({ magic: sentinel, conditions: ["poisoned"] }),
    ).toBe(own);
  });
});
