// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-damage-zero-hit-point-protection
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.DAMAGE_ZERO_HP_PROTECTION
import { appendFileSync } from "node:fs";
import { armorClassDelta } from "@dnd/shared-algebras/armor-class-algebra";
import { proficiencyBonus } from "@dnd/shared/types";
import { expect, test } from "vitest";

import {
  discoverBattleActCandidates,
  endTurn,
  resolveBattleSubject,
  snapshotBattle,
  type BattleState,
} from "./index.ts";
import {
  attackBonus,
  attackDamageDispositionFill,
  attackRollFill,
  battleAbilityModifier,
  battleId,
  characterSeed,
  damageRollFill,
  defaultArmorClassState,
  requireAttackDamageDice,
  requireHole,
  requireResolved,
  spellRecord,
  startBattleRight,
  supportedBattleUnitRef,
  targetFill,
  testCharacterD20Statistics,
  testLongswordAttack,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { combatantId } from "./identity.ts";
import { castDeathWard } from "./death-ward.test-support.ts";
// Verbatim frozen external input from bendnd#220. SHA-256
// 5579e1eaffc2002f1ed7849a2496c347bf71a6c5b28af07d1f8961e7645c33a3.
import frozen from "./fixtures/death-ward-donor-cases.json";

const { fixture } = frozen;
const fighterId = combatantId(fixture.attack.attacker);
const clericId = combatantId(fixture.attack.target);

function startCase(initialHp: number): BattleState {
  const fighter = fixture.fighter;
  const cleric = fixture.cleric;
  const [fighterInitiative, clericInitiative] = fixture.initiativeFaces;
  if (fighterInitiative === undefined || clericInitiative === undefined) {
    throw new Error("Expected two frozen Initiative faces.");
  }
  const longsword = testLongswordAttack();
  const strengthModifier = Math.floor((fighter.strength - 10) / 2);
  const fighterSeed = characterSeed({
    combatantId: fighterId,
    initiative: fighterInitiative,
    classLevel: fighter.level,
    currentHp: fighter.hp,
    maxHp: fighter.maximumHp,
    characterUnitRefs: [
      supportedBattleUnitRef(
        unitLibrary.requireUnit(`species_${fighter.species}`),
      ),
    ],
    d20Statistics: testCharacterD20Statistics({ str: fighter.strength }),
    attack: {
      ...longsword,
      abilityModifier: battleAbilityModifier(strengthModifier),
      attackBonus: attackBonus(strengthModifier + fighter.proficiencyBonus),
    },
  });
  return startBattleRight({
    battleId: battleId("death-ward-donor-oracle"),
    combatants: [
      {
        ...fighterSeed,
        creatureInit: {
          ...fighterSeed.creatureInit,
          weaponProficiencies: [
            {
              kind: "weapon_category" as const,
              category: "martial" as const,
            },
          ],
        },
      },
      characterSeed({
        combatantId: clericId,
        initiative: clericInitiative,
        classLevel: cleric.level,
        currentHp: initialHp,
        maxHp: cleric.maximumHp,
        tempHp: cleric.temporaryHp,
        attack: null,
        characterUnitRefs: [
          supportedBattleUnitRef(
            unitLibrary.requireUnit(`species_${cleric.species}`),
          ),
        ],
        d20Statistics: testCharacterD20Statistics({
          con: cleric.constitution,
          wis: cleric.wisdom,
        }),
        armorClass: {
          ...defaultArmorClassState(),
          bonuses: [{ kind: "flat", bonus: armorClassDelta(cleric.ac - 10) }],
        },
        spellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "cleric",
            abilityModifier: battleAbilityModifier(
              Math.floor((cleric.wisdom - 10) / 2),
            ),
          },
          proficiencyBonus: proficiencyBonus(3),
          canCastSpells: true,
          cantrips: [],
          preparedSpells: cleric.preparedSpells.map((id) =>
            spellRecord(id.replaceAll("-", "_")),
          ),
          featurePreparedSpells: [],
          spellAccesses: [],
          spellbookRitualSpellAccesses: [],
          invocationSpellAccesses: [],
          spellSlots: [{ spellLevel: 4, count: 1 }],
        },
      }),
    ],
  });
}

function observations(state: BattleState) {
  const cleric = state.combatants.get(clericId);
  const snapshot = snapshotBattle(state).combatants.find(
    (creature) => creature.combatantId === clericId,
  );
  if (cleric?.origin.kind !== "character" || snapshot === undefined) {
    throw new Error("Expected the initialized Cleric.");
  }
  return {
    hp: Number(snapshot.hp),
    wardActive: snapshot.activeEffectOccurrences.some(
      ({ activeEffectKind }) =>
        activeEffectKind === "spellDamageZeroHitPointProtection",
    ),
    level4SlotsUsed: cleric.origin.spellcasting?.spellSlots.find(
      ({ spellLevel }) => spellLevel === fixture.cast.slotLevel,
    )?.expended,
    unconscious: snapshot.conditions.includes("unconscious"),
  };
}

function castWard(state: BattleState): BattleState {
  const cast = castDeathWard(state, clericId, clericId);
  expect(cast.snapshot.turn.actionTakenThisTurn).toBe(true);
  return cast.state;
}

function attack(state: BattleState): BattleState {
  const { attackFace, attackTotal, damageFace, damageType, unadjustedDamage } =
    fixture.attack;
  const act = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.actorId === fighterId &&
      subject.attackAbility === "str",
  );
  if (act === undefined) throw new Error("Expected a native longsword Attack.");
  const { subject } = act;
  const resolve = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) => resolveBattleSubject({ state, subject, fills });

  const target = requireHole(resolve([]), "targetChoice");
  const targetSelection = targetFill(target, clericId);
  const roll = requireHole(resolve([targetSelection]), "attackRoll");
  expect(roll).toMatchObject({ attackBonus: attackTotal - attackFace });
  const attackFill = attackRollFill(roll, {
    total: attackTotal,
    naturalD20: attackFace,
  });
  const damage = requireHole(
    resolve([targetSelection, attackFill]),
    "rolledDice",
  );
  const fills = [
    targetSelection,
    attackFill,
    damageRollFill(damage, damageFace),
  ];
  expect(requireAttackDamageDice(damage)).toEqual([
    { dice: 1, dieSize: Number(fixture.attack.damageDie.slice(1)) },
  ]);
  expect(damage.holeId).toContain(
    `1${fixture.attack.damageDie}+${unadjustedDamage - damageFace}-${damageType}`,
  );
  let result = resolve(fills);
  if (result.tag === "needsHoles") {
    const disposition = requireHole(result, "attackDamageDisposition");
    result = resolve([
      ...fills,
      attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
    ]);
  }
  const attacked = requireResolved(result);
  expect(attacked.snapshot.turn.actionTakenThisTurn).toBe(true);
  return attacked.state;
}

const end = (state: BattleState, actorId: typeof fighterId) =>
  requireResolved(endTurn({ state, actorId })).state;

test.each(frozen.cases)(
  "$id matches the frozen Death Ward oracle",
  (scenario) => {
    let state = startCase(scenario.initialHp);
    expect(snapshotBattle(state).turnOrder).toEqual([fighterId, clericId]);
    expect(observations(state).level4SlotsUsed).toBe(
      fixture.cleric.level4SlotsUsed,
    );
    let afterCast: ReturnType<typeof observations> | undefined;
    if (scenario.cast) {
      // The reference cast before initiative. The public TS route casts on the
      // Cleric's setup turn and resumes the frozen sequence on the next Fighter turn.
      state = castWard(end(state, fighterId));
      afterCast = observations(state);
      expect(afterCast).toEqual(scenario.expected.afterCast);
      state = end(state, clericId);
    }

    const measured = [];
    for (const action of scenario.actions) {
      if (action === "advance-to-next-fighter-turn") {
        state = end(end(state, fighterId), clericId);
      } else {
        expect(action).toBe("attack");
        state = attack(state);
        measured.push(observations(state));
      }
    }
    expect(measured).toEqual(scenario.expected.attacks);
    const observationFile = process.env.DND_DEATH_WARD_ORACLE_OBSERVATIONS;
    if (observationFile !== undefined) {
      appendFileSync(
        observationFile,
        JSON.stringify({ case: scenario.id, afterCast, attacks: measured }) +
          "\n",
      );
    }
  },
);
