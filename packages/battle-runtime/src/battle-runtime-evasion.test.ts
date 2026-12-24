// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.SAVE_DAMAGE_REPLACEMENT
// Evasion, a trait of the Assassin's Stat Block and a Monk and Rogue feature,
// on each kind of effect that allows a Dexterity saving throw for half damage.
// The Dragonborn's Breath Weapon and the Glyph of Warding's explosive rune are
// tried where their own tests are.
// RAW: .references/srd-5.2.1/monsters-A-Z.md, "Assassin", "Evasion": "If the
// assassin is subjected to an effect that allows it to make a Dexterity saving
// throw to take only half damage, the assassin instead takes no damage if it
// succeeds on the save and only half damage if it fails. It can't use this
// trait if it has the Incapacitated condition." classes.md, "Evasion", says the
// same of a character.
import { DieRollResult } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { mediumAssassin } from "./assassin.test-support.ts";
import { halfDamageSaveResult } from "./battle-reducer/save-damage-result.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import type { BattleResolutionResult } from "./battle-state-execution.ts";
import {
  applyCondition,
  battleId,
  characterSeed,
  damageRollFill,
  dexHalfDamageCantrip,
  discoverBattleActCandidates,
  endTurn,
  evasionFeature,
  goblinId,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  startBattleRight,
  statBlockCreatureInit,
  testBattleCreatureStateWithConditions,
  wizardId,
  wizardSpellcasting,
  type BattleFill,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  exhaleOnConcentratingCaster,
  exhaleSaveFill,
} from "./dragons-breath-exhale.test-support.ts";
import type { CombatantId } from "./identity.ts";
import {
  flamingSphereUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  flamingSphereAreaFill,
  flamingSphereEndTurnAct,
  flamingSphereRamAct,
  flamingSphereRamMovementFill,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** The damage the effect did to the creature, once it's resolved. */
function damageTaken(
  before: BattleState,
  result: BattleResolutionResult,
  targetId: CombatantId,
): number {
  const { state } = requireResolved(result);
  return (
    Number(requireCombatant(before, targetId).hp) -
    Number(requireCombatant(state, targetId).hp)
  );
}

/** Resolves the act, answering its damage roll if it asks for one. */
function resolveWithDamageRoll(
  state: BattleState,
  subject: BattleSubject,
  fills: readonly BattleFill[],
  dice: readonly [number, ...number[]],
): BattleResolutionResult {
  const result = resolveBattleSubject({ state, subject, fills });
  if (result.tag !== "needsHoles") return result;
  const damage = requireResultHole(result, "rolledDice");
  return resolveBattleSubject({
    state,
    subject,
    fills: [...fills, damageRollFillWithGroups(damage, [dice])],
  });
}

describe("an Assassin's Evasion against a spell cast at it", () => {
  const base = startBattleRight({
    battleId: battleId("battle-wizard-assassin"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [dexHalfDamageCantrip()],
          preparedSpells: [],
        }),
      }),
      statBlockCreatureInit({ statBlock: mediumAssassin, initiative: 10 }),
    ],
  });
  const paralyzed: BattleState = {
    ...base,
    combatants: new Map(base.combatants).set(
      goblinId,
      testBattleCreatureStateWithConditions(
        requireCombatant(base, goblinId),
        applyCondition(
          requireCombatant(base, goblinId).standaloneConditions,
          "paralyzed",
        ),
      ),
    ),
  };

  test.each([
    { name: "a success", state: base, succeeded: true, damage: 0 },
    { name: "a failure", state: base, succeeded: false, damage: 3 },
    {
      name: "a failure while Incapacitated",
      state: paralyzed,
      succeeded: false,
      damage: 6,
    },
  ])("takes $damage of 6 damage on $name", ({ state, succeeded, damage }) => {
    const subject = discoverBattleActCandidates(state).find(
      (candidate) => candidate.subject.tag === "actionSpell",
    )?.subject;
    if (subject === undefined) throw new Error("Expected the cantrip.");
    const saveFill = savingThrowOutcomeFill(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: [] }),
        "savingThrowOutcome",
      ),
      [{ targetId: goblinId, succeeded, withoutRoll: true }],
    );
    const afterSave = resolveBattleSubject({
      state,
      subject,
      fills: [saveFill],
    });
    const result =
      afterSave.tag === "needsHoles"
        ? resolveBattleSubject({
            state,
            subject,
            fills: [
              saveFill,
              damageRollFill(requireResultHole(afterSave, "rolledDice"), 6),
            ],
          })
        : afterSave;
    expect(damageTaken(state, result, goblinId)).toBe(damage);
  });

  test("doesn't come from a character's other procedures", () => {
    const outcome = (savingThrowSucceeded: boolean) =>
      halfDamageSaveResult({
        state: base,
        target: requireCombatant(base, wizardId),
        ability: "dex",
        savingThrowSucceeded,
      });
    expect([outcome(true), outcome(false)]).toEqual(["half", "full"]);
  });

  test("doesn't reach a Constitution saving throw", () => {
    const outcome = (savingThrowSucceeded: boolean) =>
      halfDamageSaveResult({
        state: base,
        target: requireCombatant(base, goblinId),
        ability: "con",
        savingThrowSucceeded,
      });
    expect([outcome(true), outcome(false)]).toEqual(["half", "full"]);
  });
});

describe("an Assassin's Evasion against Flaming Sphere", () => {
  function castSphere() {
    const session = spellBattle({
      preparedSpells: [spellRecord(flamingSphereUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetStatBlock: mediumAssassin,
    });
    const act = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const { state } = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          flamingSphereAreaFill(
            requireHole(act.initialHoles, "spellAreaChoice"),
          ),
        ],
      }),
    );
    return { session, state };
  }
  const CASES = [
    { outcome: "success", succeeded: true, damage: 0 },
    { outcome: "failure", succeeded: false, damage: 3 },
  ];

  test.each(CASES)(
    "ending its turn by the sphere, takes $damage of 7 damage on a $outcome",
    ({ succeeded, damage }) => {
      const { session, state: cast } = castSphere();
      const { state } = requireResolved(
        endTurn({ state: cast, actorId: spellCasterId }),
      );
      const act = flamingSphereEndTurnAct(
        battleRuntimeSessionForTest({ ...session, state }),
      );
      const save = requireHole(act.initialHoles, "savingThrowOutcome");
      const result = resolveWithDamageRoll(
        state,
        act.subject,
        [singleTargetSavingThrowOutcomeFill(save, spellTargetId, succeeded)],
        [3, 4],
      );
      expect(damageTaken(state, result, spellTargetId)).toBe(damage);
    },
  );

  test.each(CASES)(
    "rammed by the sphere, takes $damage of 7 damage on a $outcome",
    ({ succeeded, damage }) => {
      const { session, state } = castSphere();
      const act = flamingSphereRamAct(
        battleRuntimeSessionForTest({ ...session, state }),
      );
      const save = requireHole(act.initialHoles, "savingThrowOutcome");
      const result = resolveWithDamageRoll(
        state,
        act.subject,
        [
          flamingSphereRamMovementFill(
            requireHole(act.initialHoles, "movableZoneRamMovement"),
          ),
          singleTargetSavingThrowOutcomeFill(save, spellTargetId, succeeded),
        ],
        [3, 4],
      );
      expect(damageTaken(state, result, spellTargetId)).toBe(damage);
    },
  );
});

describe("a character's Evasion against Dragon's Breath", () => {
  test.each([
    { evasion: true, succeeded: true, damage: 0 },
    { evasion: false, succeeded: true, damage: 4 },
  ])(
    "takes $damage of 9 damage on a success with Evasion $evasion",
    ({ evasion, succeeded, damage }) => {
      const { state, subject, saveHole } = exhaleOnConcentratingCaster({
        casterClassLevels: [
          { className: "wizard", level: 3 },
          { className: "rogue", level: 7 },
        ],
        casterSpellcastingSourceClassName: "wizard",
        casterUnitFeatures: evasion ? [evasionFeature()] : [],
      });
      const fills: BattleFill[] = [
        exhaleSaveFill(saveHole, {
          succeeded,
          d20TestRoll: { tag: "single", naturalD20: DieRollResult(15) },
        }),
      ];
      const needsDamage = resolveBattleSubject({ state, subject, fills });
      if (needsDamage.tag === "needsHoles") {
        fills.push(
          damageRollFillWithGroups(
            requireResultHole(needsDamage, "rolledDice"),
            [[3, 3, 3]],
          ),
        );
      }
      const afterDamage = resolveBattleSubject({ state, subject, fills });
      // Only damage taken puts the caster's Concentration to a save.
      expect(afterDamage.tag).toBe(damage === 0 ? "resolved" : "needsHoles");
      const result =
        afterDamage.tag === "needsHoles"
          ? resolveBattleSubject({
              state,
              subject,
              fills: [
                ...fills,
                {
                  kind: "concentrationSavingThrow",
                  holeId: requireResultHole(
                    afterDamage,
                    "concentrationSavingThrow",
                  ).holeId,
                  value: { succeeded: true, withoutRoll: true },
                },
              ],
            })
          : afterDamage;
      expect(damageTaken(state, result, spellCasterId)).toBe(damage);
    },
  );
});
