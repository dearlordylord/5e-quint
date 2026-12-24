import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { statBlockId } from "@dnd/shared/game-facts";
import {
  requireCharacterSpellProcedureRefForTest,
  startBattleSessionRight,
  findAct,
  requireResolved,
  requireHole,
  targetFill,
  savingThrowOutcomeFill,
  damageRollFill,
  damageRollFillWithGroups,
  characterSeed,
  statBlockCreatureInit,
  skeletonCreatureInit,
  wizardSpellcasting,
  spellRecord,
  magicSubject,
  expendedLevelOneSlots,
  skeletonId,
  wizardId,
  secondSkeletonId,
  statBlockCatalog,
  battleId,
  resolveBattleSubject,
  spellSlotInvocationRef,
} from "./battle-runtime.test-support.ts";
import type { BattleSubject } from "./battle-runtime.test-support.ts";
import { describe, expect, test } from "vitest";

describe("battle runtime: Sacred Flame, Inflict Wounds, and Burning Hands", () => {
  test("Sacred Flame uses a creature target before Dexterity Saving Throw damage", () => {
    const state = startBattleSessionRight({
      battleId: battleId("battle-sacred-flame"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Cleric",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [spellRecord("sacred_flame")],
            preparedSpells: [],
          }),
        }),
        skeletonCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = findAct(state, magicSubject("sacred_flame")).subject;
    const target = requireHole(
      resolveBattleSubject({ state: state.state, subject, fills: [] }),
      "targetChoice",
    );
    const savingThrows = requireHole(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [targetFill(target, skeletonId)],
      }),
      "savingThrowOutcome",
    );
    expect(savingThrows).toMatchObject({
      label: "Spell Saving Throw outcome",
      ability: "dex",
      dc: { kind: "caster_spell_save_dc" },
    });
    const damage = requireHole(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [
          targetFill(target, skeletonId),
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: skeletonId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      label: "Spell damage (1d8-radiant)",
    });
    const result = resolveBattleSubject({
      state: state.state,
      subject,
      fills: [
        targetFill(target, skeletonId),
        savingThrowOutcomeFill(savingThrows, [
          {
            targetId: skeletonId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
        damageRollFill(damage, 7),
      ],
    });

    expect(result).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: wizardId, hp: 12 },
          { combatantId: skeletonId, hp: 6 },
        ],
        turn: { actionResources: [] },
      },
    });

    const success = resolveBattleSubject({
      state: state.state,
      subject,
      fills: [
        targetFill(target, skeletonId),
        savingThrowOutcomeFill(savingThrows, [
          { targetId: skeletonId, succeeded: true, withoutRoll: true as const },
        ]),
      ],
    });
    expect(success).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: wizardId },
          { combatantId: skeletonId, hp: 13 },
        ],
      },
    });
  });

  test("Inflict Wounds spends a slot and applies half damage on a successful Constitution save", () => {
    const state = startBattleSessionRight({
      battleId: battleId("battle-inflict-wounds"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Cleric",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("inflict_wounds")],
            spellSlots: [{ spellLevel: 2, count: 1 }],
          }),
        }),
        skeletonCreatureInit({ initiative: 10 }),
      ],
    });
    const subject: BattleSubject = {
      tag: "actionSpell",
      actorId: wizardId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        state,
        wizardId,
        spellSlotInvocationRef("inflict_wounds", 2, "saveGatedDamage"),
      ),
      mode: { tag: "cast" },
    };
    const target = requireHole(
      resolveBattleSubject({ state: state.state, subject, fills: [] }),
      "targetChoice",
    );
    const savingThrows = requireHole(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [targetFill(target, skeletonId)],
      }),
      "savingThrowOutcome",
    );
    const damage = requireHole(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [
          targetFill(target, skeletonId),
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: skeletonId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      label: "Spell damage (3d10-necrotic)",
    });

    const result = requireResolved(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [
          targetFill(target, skeletonId),
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: skeletonId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ]),
          damageRollFillWithGroups(damage, [[5, 5, 5]]),
        ],
      }),
    );

    expect(result).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: wizardId, hp: 12 },
          { combatantId: skeletonId, hp: 6 },
        ],
        turn: { actionResources: [] },
      },
    });
    expect(expendedLevelOneSlots(result, wizardId)).toBe(0);
    const caster = result.state.combatants.get(wizardId);
    if (caster?.origin.kind !== "character") {
      throw new Error("Expected character spellcaster.");
    }
    expect(caster.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 2, count: 1, expended: 1 },
    ]);
  });

  test("Burning Hands uses self-origin Cone outcomes, Fire damage, slot scaling, and slot spend", () => {
    const state = startBattleSessionRight({
      battleId: battleId("battle-burning-hands"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("burning_hands")],
            spellSlots: [{ spellLevel: 2, count: 1 }],
          }),
        }),
        skeletonCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: secondSkeletonId,
          statBlockName: "Second Skeleton",
          initiative: 8,
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_skeleton"),
          ),
        }),
      ],
    });
    const subject: BattleSubject = {
      tag: "actionSpell",
      actorId: wizardId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        state,
        wizardId,
        spellSlotInvocationRef("burning_hands", 2, "saveGatedDamage"),
      ),
      mode: { tag: "cast" },
    };
    const savingThrows = requireHole(
      resolveBattleSubject({ state: state.state, subject, fills: [] }),
      "savingThrowOutcome",
    );
    expect(savingThrows).toMatchObject({
      label: "Spell self-origin Cone Saving Throw outcomes",
      ability: "dex",
    });
    const saveFill = savingThrowOutcomeFill(savingThrows, [
      { targetId: skeletonId, succeeded: false, withoutRoll: true as const },
      {
        targetId: secondSkeletonId,
        succeeded: true,
        withoutRoll: true as const,
      },
    ]);
    if (!("area" in saveFill.value)) {
      throw new Error("Expected area Saving Throw fill.");
    }
    expect(saveFill.value.area).toEqual({
      originAnchorId: wizardId,
      affectedTargetIds: [skeletonId, secondSkeletonId],
    });
    const damage = requireHole(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      label: "Spell damage (4d6-fire)",
    });

    const result = requireResolved(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [saveFill, damageRollFillWithGroups(damage, [[3, 3, 3, 3]])],
      }),
    );

    expect(result).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: wizardId, hp: 12 },
          { combatantId: skeletonId, hp: 1 },
          { combatantId: secondSkeletonId, hp: 7 },
        ],
        turn: { actionResources: [] },
      },
    });
    const caster = result.state.combatants.get(wizardId);
    if (caster?.origin.kind !== "character") {
      throw new Error("Expected character spellcaster.");
    }
    expect(caster.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 2, count: 1, expended: 1 },
    ]);
  });

  test("Burning Hands rejects self-origin Cone outcomes anchored to another combatant", () => {
    const state = startBattleSessionRight({
      battleId: battleId("battle-burning-hands-invalid-origin"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("burning_hands")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        skeletonCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = findAct(state, magicSubject("burning_hands")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({ state: state.state, subject, fills: [] }),
      "savingThrowOutcome",
    );

    expect(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: savingThrows.holeId,
            value: {
              area: {
                originAnchorId: skeletonId,
                affectedTargetIds: [skeletonId],
              },
              outcomes: [
                {
                  targetId: skeletonId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ],
            },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Self-origin Cone save-gate spell area must originate from the caster.",
    });
  });

  test("Burning Hands can resolve with an empty table-supplied Cone membership", () => {
    const state = startBattleSessionRight({
      battleId: battleId("battle-burning-hands-empty-cone"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("burning_hands")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        skeletonCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = findAct(state, magicSubject("burning_hands")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({ state: state.state, subject, fills: [] }),
      "savingThrowOutcome",
    );
    const result = requireResolved(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [savingThrowOutcomeFill(savingThrows, [])],
      }),
    );

    expect(result).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: wizardId, hp: 12 },
          { combatantId: skeletonId, hp: 13 },
        ],
        turn: { actionResources: [] },
      },
    });
    const caster = result.state.combatants.get(wizardId);
    if (caster?.origin.kind !== "character") {
      throw new Error("Expected character spellcaster.");
    }
    expect(caster.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 1, count: 1, expended: 1 },
    ]);
  });
});
