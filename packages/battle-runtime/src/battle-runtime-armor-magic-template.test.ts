// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.ARMOR_MAGIC_TEMPLATE
// KERNEL-COVERAGE: parity-witness BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.armor-class-bonus-template
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.armor-burden-relief-template
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.critical-hit-suppression-template
// RAW: .references/srd-5.2.1/magic-items.md, "Adamantine Armor" ("While you're
// wearing it, any Critical Hit against you becomes a normal hit") and "Mithral
// Armor" ("If the armor normally imposes Disadvantage on Dexterity (Stealth)
// checks or has a Strength requirement, the mithral version of the armor
// doesn't"); equipment.md, "Strength" and "Stealth".
import { abilityScore } from "@dnd/shared/types";
import { unitId } from "@dnd/shared/game-facts";
import {
  armorClassDelta,
  defaultArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import type { ArmorMagic } from "@dnd/shared-algebras/armor-magic-algebra";
import { describe, expect, test } from "vitest";

import { armorClassContributions } from "./battle-reducer/armor-class-collector.ts";
import { abilityCheckRollModeContributions } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  battleId,
  battleObjectId,
  battleResolutionHolesForTest,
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
  options: { readonly unconscious?: true } = {},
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
        ...(options.unconscious === true
          ? { conditions: ["unconscious" as const] }
          : {}),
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
  if (hole.kind === "targetChoice") return targetFill(hole, wearerId);
  if (hole.kind === "attackRoll") return attackRollFill(hole, roll);
  if (hole.kind === "damageTypeChoice")
    return { kind: "damageTypeChoice", holeId: hole.holeId, value: "fire" };
  throw new Error(`Unexpected ${hole.kind} hole.`);
}

// A natural 20 hits whatever its total is, so each attack still hits.
const natural20 = { total: 5, naturalD20: 20 };

type AttackRoute = {
  readonly route: string;
  readonly attack: (armor: ChainMail) => {
    readonly state: BattleState;
    readonly subject: BattleSubject;
  };
};

function castAtWearer(spellId: string): AttackRoute["attack"] {
  return (armor) => {
    const session = attackedWearerSession(armor);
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
    attack: (armor) => {
      const { state } = attackedWearerSession(armor);
      return { state, subject: fighterAttackSubject(state) };
    },
  },
  {
    route: "a Stat Block attack",
    attack: (armor) => {
      const state = [fighterId, wizardId, wearerId].reduce(
        (current, actorId) =>
          requireResolved(endTurn({ state: current, actorId })).state,
        attackedWearerSession(armor).state,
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
    attack: (armor) => {
      const session = attackedWearerSession(armor);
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
          trigger: "attackHit",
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

  test("a hit on its Unconscious wearer from within 5 feet is a normal hit", () => {
    const critical = (armor: ChainMail) => {
      const { state } = attackedWearerSession(armor, { unconscious: true });
      return hitIsCritical(state, fighterAttackSubject(state), {
        total: 18,
        naturalD20: 13,
        rollMode: "advantage",
      });
    };
    expect(critical({ magic: adamantine })).toBe(false);
    expect(critical({ magic: mithral })).toBe(true);
  });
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

describe("Armor, +1, +2, or +3 in Battle", () => {
  test("its bonus is a named part of the wearer's Armor Class", () => {
    const seed = chainMail({ magic: plusTwo });
    const { state } = startBattleSessionRight({
      battleId: battleId("armor-magic-template-bonus"),
      combatants: [
        characterSeed({
          initiative: 20,
          attack: null,
          ...seed,
          armorClass: {
            ...seed.armorClass,
            bonuses: [
              {
                kind: "wearing_armor",
                bonus: armorClassDelta(2),
                categories: ["heavy"],
                sourceUnitId: plusTwo.templateUnitId,
              },
            ],
          },
        }),
      ],
    });
    expect(
      armorClassContributions(state, requireCombatant(state, fighterId), null),
    ).toEqual([
      { role: "baseCalculation", source: "wornArmor", armorClass: 16 },
      { role: "modifier", source: "wornArmorBonus", delta: 2 },
    ]);
  });
});
