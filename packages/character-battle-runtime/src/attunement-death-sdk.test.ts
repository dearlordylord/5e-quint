import { rebuildCharacterSheet } from "@dnd/character-sheet-runtime";
import {
  Hp,
  abilityScore,
  resourceCount,
  spellSlotLevel,
} from "@dnd/shared/types";
import { Result } from "effect";
import assert from "node:assert/strict";
import { test, expect } from "vitest";
import {
  combatantId,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import {
  ownedWornItem,
  attunedWornItem,
} from "../../character-creation-runtime/src/worn-item.test-support.ts";
import { withKilledCreature } from "../../battle-runtime/src/revivify.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { requireHole } from "../../battle-runtime/src/unit-profile-admission-creature-fixture.test-support.ts";
import { battleProcedureExecutionRefForSpellHoleForTest } from "../../battle-runtime/src/battle-runtime.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveWizardBuild,
  levelFiveClericBuild,
  requireCharacterCombatant,
  requireSuccess,
  unitLibrary,
  type FixtureBuild,
} from "./sdk-integration.test-support.ts";

const wearerId = combatantId("attunement-wearer");
const healerId = combatantId("attunement-healer");

function jsonRestored(session: BattleRuntimeSession): BattleRuntimeSession {
  const saved = requireSuccess(retainBattleRuntimeContinuation(session, null));
  const decoded: typeof saved = JSON.parse(
    JSON.stringify(saved, (_key, value: unknown) =>
      value instanceof Map
        ? { testMapEntries: [...value] }
        : value instanceof Set
          ? { testSetValues: [...value] }
          : value,
    ),
    (_key, value: unknown) =>
      typeof value === "object" &&
      value !== null &&
      "testMapEntries" in value &&
      Array.isArray(value.testMapEntries)
        ? new Map(value.testMapEntries)
        : typeof value === "object" &&
            value !== null &&
            "testSetValues" in value &&
            Array.isArray(value.testSetValues)
          ? new Set(value.testSetValues)
          : value,
  );
  return requireSuccess(restoreBattleRuntimeContinuation(decoded)).session;
}

function revived(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = spellAct({ session, spellId: "revivify", slotLevel: 3 });
  const hole = requireHole(act.initialHoles, "targetChoice");
  const target = spellTargetFill(hole, "revivify", healerId, wearerId);
  const result = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: act.subject,
      fills: [
        {
          ...target,
          spatialFacts: [
            ...(target.spatialFacts ?? []),
            {
              kind: "spellTargetSpiritDecision",
              casterId: healerId,
              targetId: wearerId,
              sourceProcedureRef:
                battleProcedureExecutionRefForSpellHoleForTest(hole),
              decision: "returns",
            },
          ],
        },
      ],
    },
  });
  assert(result.tag === "settled");
  return result.session;
}

function wornBattle(
  definitionId: string,
  attuned: boolean,
  spentSlot = false,
  originFeat: Partial<
    Pick<FixtureBuild, "background" | "magicInitiateSpellAccesses">
  > = {},
) {
  const item = ownedWornItem("copy:death-worn", definitionId);
  const build = levelFiveWizardBuild({
    preparedSpells: [unitId("burning_hands")],
  });
  const fixture = characterSheet({
    characterIdText: "character:death-worn",
    combatantId: wearerId,
    initiative: 20,
    currentHp: 1,
    build: {
      ...build,
      ...originFeat,
      abilityScores: {
        ...build.abilityScores,
        int: abilityScore(14),
        con: abilityScore(14),
        str: abilityScore(8),
      },
      equipment: {
        ...build.equipment,
        owned: [...build.equipment.owned, item],
        loadout: { ...build.equipment.loadout, wornItems: [item.instanceId] },
        ...(attuned ? { attunements: [attunedWornItem(item.instanceId)] } : {}),
      },
    },
  });
  const sheet = spentSlot
    ? requireSuccess(
        rebuildCharacterSheet({
          characterId: fixture.sheet.characterId,
          build: fixture.sheet.build,
          currentHp: Hp(1),
          hitPointMaximumReduction: Hp(0),
          tempHp: Hp(0),
          conditions: [],
          companion: { tag: "none" },
          unitLibrary,
          spellSlotExpenditures: [
            { spellLevel: spellSlotLevel(1), expended: resourceCount(1) },
          ],
        }),
      )
    : fixture.sheet;
  const session = battleSessionFromSheets({
    battleIdText: "battle:attunement-death",
    characters: [
      { ...fixture, sheet },
      characterSheet({
        characterIdText: "character:death-healer",
        combatantId: healerId,
        initiative: 30,
        build: levelFiveClericBuild({ preparedSpells: [unitId("revivify")] }),
      }),
    ],
    monsters: [],
  });
  return { sheet, session };
}

test.each([
  "magic_item_amulet_of_health",
  "magic_item_headband_of_intellect",
  "magic_item_gauntlets_of_ogre_power",
])(
  "death removes %s calculations through revival and JSON settlement",
  (definitionId) => {
    const { sheet, session } = wornBattle(definitionId, true);
    const natural = requireCharacterCombatant(
      wornBattle(definitionId, false).session.state,
      wearerId,
    );
    const opening = requireCharacterCombatant(session.state, wearerId);
    expect(opening.origin.attunement?.kind).toBe("available");
    expect(opening.armorClass).not.toEqual(natural.armorClass);
    const restoredOpening = jsonRestored(session);
    expect(requireCharacterCombatant(restoredOpening.state, wearerId)).toEqual(
      opening,
    );
    const deadSession = withKilledCreature(restoredOpening, wearerId);
    const dead = requireCharacterCombatant(deadSession.state, wearerId);
    expect(dead.maxHp).toBe(natural.maxHp);
    expect(dead.armorClass).toEqual(natural.armorClass);
    expect(dead.origin.attack).toEqual(natural.origin.attack);
    expect(dead.origin.unarmedStrike).toEqual(natural.origin.unarmedStrike);
    expect(dead.origin.otherOwnedWeaponAttacks).toEqual(
      natural.origin.otherOwnedWeaponAttacks,
    );
    expect(dead.origin.execution.procedureBindings).toEqual(
      natural.origin.execution.procedureBindings,
    );
    expect(dead.origin.spellcasting).toEqual(natural.origin.spellcasting);
    expect(dead.origin.attunement).toEqual({ kind: "ended" });
    expect(dead.origin.resources).toEqual(opening.origin.resources);
    const returnedSession = jsonRestored(revived(jsonRestored(deadSession)));
    const returned = requireCharacterCombatant(returnedSession.state, wearerId);
    expect(returned.hp).toBe(1);
    expect(returned.deathTime).toBeNull();
    const diedAgain = requireCharacterCombatant(
      withKilledCreature(returnedSession, wearerId).state,
      wearerId,
    );
    expect(diedAgain.maxHp).toBe(natural.maxHp);
    expect(diedAgain.origin.execution).toEqual(returned.origin.execution);
    expect(returned.maxHp).toBe(natural.maxHp);
    expect(returned.origin.execution).toEqual(dead.origin.execution);
    expect(returned.origin.attunement).toEqual({ kind: "ended" });
    expect(returned.origin.resources).toEqual(opening.origin.resources);
    expect(returned.origin.spellcasting?.spellSlots).toEqual(
      opening.origin.spellcasting?.spellSlots,
    );
    const settled = requireSuccess(
      settleCharacterSheetFromBattle({
        sheet,
        battleSession: returnedSession,
        combatantId: wearerId,
        unitLibrary,
      }),
    );
    expect(settled.resourceExpenditures).toEqual(sheet.resourceExpenditures);
    expect(settled.build.equipment).not.toHaveProperty("attunements");
    expect(settled.build.equipment.owned).toEqual(sheet.build.equipment.owned);
    expect(settled.build.equipment.loadout).toEqual(
      sheet.build.equipment.loadout,
    );
    expect(settled.hitPoints).toMatchObject({ tag: "positive", currentHp: 1 });
  },
);

test("retained available Attunement rejects an unbound replacement and unknown payload fields", () => {
  const { session } = wornBattle("magic_item_headband_of_intellect", true);
  const saved = requireSuccess(retainBattleRuntimeContinuation(session, null));
  const wearer = requireCharacterCombatant(session.state, wearerId);
  const healer = requireCharacterCombatant(session.state, healerId);
  const attunement = wearer.origin.attunement;
  assert(attunement?.kind === "available");
  const [replacement] = attunement.end.procedures;
  const [foreign] = healer.origin.execution.procedureBindings;
  assert(replacement !== undefined && foreign !== undefined);
  const endVariants = [
    {
      ...attunement.end,
      procedures: [{ ...replacement, procedureRef: foreign.procedureRef }],
    },
    { ...attunement.end, unknownReplacementOwner: true },
  ];
  for (const end of endVariants) {
    const forged = {
      ...saved,
      sessions: saved.sessions.map((retained) => ({
        ...retained,
        state: {
          ...retained.state,
          combatants: new Map(retained.state.combatants).set(wearerId, {
            ...wearer,
            origin: {
              ...wearer.origin,
              attunement: { kind: "available", end },
            },
          }),
        },
      })),
    };
    expect(Result.isFailure(restoreBattleRuntimeContinuation(forged))).toBe(
      true,
    );
  }
});

test("a spent spell slot stays spent through attuned Gauntlets death and revival", () => {
  const { sheet, session } = wornBattle(
    "magic_item_gauntlets_of_ogre_power",
    true,
    true,
  );
  const opening = requireCharacterCombatant(session.state, wearerId);
  const returnedSession = jsonRestored(
    revived(jsonRestored(withKilledCreature(session, wearerId))),
  );
  const returned = requireCharacterCombatant(returnedSession.state, wearerId);
  expect(returned.origin.resources).toEqual(opening.origin.resources);
  const settled = requireSuccess(
    settleCharacterSheetFromBattle({
      sheet,
      battleSession: returnedSession,
      combatantId: wearerId,
      unitLibrary,
    }),
  );
  expect(settled.spellSlotExpenditures).toEqual([
    { spellLevel: 1, expended: 1 },
  ]);
});

test("an attuned character keeps a feat's free casting through death", () => {
  const { session } = wornBattle(
    "magic_item_gauntlets_of_ogre_power",
    true,
    false,
    {
      background: unitId("background_sage"),
      magicInitiateSpellAccesses: [
        {
          featUnitId: unitId("feat_magic_initiate_wizard"),
          spellcastingAbility: "int",
          cantrips: [unitId("fire_bolt"), unitId("light")],
          levelOneSpell: unitId("sleep"),
        },
      ],
    },
  );
  const { resources } = requireCharacterCombatant(
    session.state,
    wearerId,
  ).origin;
  expect(resources).toContainEqual(
    expect.objectContaining({ usesRemaining: 1 }),
  );
  const dead = withKilledCreature(session, wearerId);
  expect(
    requireCharacterCombatant(dead.state, wearerId).origin.resources,
  ).toEqual(resources);
});
