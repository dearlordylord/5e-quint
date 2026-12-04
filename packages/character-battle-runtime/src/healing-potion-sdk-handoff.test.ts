// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.OWNED_CONSUMABLE_HEALING
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.owned-consumable-healing
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH599-OWNED-HEALING-POTION potion_of_healing
import {
  characterId,
  combatantId,
  initiativeScore,
  discoverBattleActs,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  snapshotBattle,
  type BattleFill,
  type BattleRuntimeTransactionResult,
} from "@dnd/battle-runtime";
import {
  decodeStoredCharacterBuild,
  retainCharacterBuild,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  characterSheetCurrentHp,
  characterSheetId,
  parseCharacterSheet,
  rebuildCharacterSheet,
  retainCharacterSheet,
  setCharacterSheetEquipmentLoadout,
} from "@dnd/character-sheet-runtime";
import {
  DieRollResult,
  Hp,
  OwnedItemInstanceIdSchema,
  movementFeet,
  resourceCount,
} from "@dnd/shared/types";
import {
  buildStatBlockCatalog,
  srdStatBlockCollection,
} from "@dnd/surface/surface/stat-block-catalog";
import { Schema } from "effect";
import { expect, test } from "vitest";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  battleCreatureInitFromCharacterBuild,
  settleCharacterSheetFromBattle,
} from "./index.ts";
import {
  battleSessionFromSheets,
  requireSuccess,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const potion = unitLibrary.requireUnit("potion_of_healing");
const statBlocks = buildStatBlockCatalog({
  collections: [srdStatBlockCollection],
});
if (statBlocks.tag !== "ok")
  throw new Error("Expected the SRD Stat Block catalog.");
const statBlockCatalog = statBlocks.catalog;

function onlyPendingHole<K extends "consumableHealingRecipient" | "rolledDice">(
  pending: BattleRuntimeTransactionResult,
  kind: K,
) {
  if (
    pending.tag !== "needsHoles" ||
    pending.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error(`Expected the issued ${kind} hole.`);
  const [hole, ...rest] = pending.resolution.envelope.frontier.holes;
  if (hole?.kind !== kind || rest.length > 0)
    throw new Error(`Expected exactly one ${kind} hole.`);
  return { hole, pending };
}

test.each(["drink", "administer"] as const)(
  "settles a stocked healing potion through the Battle and Sheet APIs (%s)",
  (method) => {
    const build = buildFor("fighter", 1);
    const retained = requireSuccess(
      retainCharacterBuild({ build, unitLibrary }),
    );
    const first = {
      kind: "itemInstance",
      instanceId: "potion:first",
      definitionId: potion.id,
      remaining: 1,
    } as const;
    const second = { ...first, instanceId: "potion:second" };
    const { equipment } = requireSuccess(
      decodeStoredCharacterBuild({
        ...retained,
        equipment: {
          ...retained.equipment,
          owned: [...retained.equipment.owned, first, second],
        },
      }),
    );
    const stocked = {
      ...build,
      equipment: { ...build.equipment, ...equipment },
    };
    const loadout = requireSuccess(
      setCharacterSheetEquipmentLoadout({
        build: stocked,
        patch: {
          shield: null,
          weapon: null,
          offHandWeapon: null,
          heldItem: {
            instanceId: Schema.decodeUnknownSync(OwnedItemInstanceIdSchema)(
              second.instanceId,
            ),
            hand: "left",
          },
        },
        unitLibrary,
      }),
    );
    const actorId = combatantId("potion-holder");
    const otherId = combatantId("potion-recipient");
    const spentPotionBuild = {
      ...stocked,
      equipment: {
        ...stocked.equipment,
        loadout,
        owned: stocked.equipment.owned.map((item) =>
          item.kind === "itemInstance" && item.instanceId === second.instanceId
            ? { ...item, remaining: resourceCount(0) }
            : item,
        ),
      },
    };
    expect(
      battleCreatureInitFromCharacterBuild({
        build: spentPotionBuild,
        combatantId: actorId,
        characterId: characterId("character:potion-holder"),
        displayName: "Potion holder",
        initiative: initiativeScore(20),
        ammunitionStocks: [],
        resourceExpenditures: [],
        unitLibrary,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: `Held consumable ${second.instanceId} must be intact and has no dawn recharge.`,
      },
    });
    const opening = {
      conditions: [],
      companion: { tag: "none" } as const,
      currentHp: Hp(2),
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      unitLibrary,
    };
    const actorSheet = requireSuccess(
      rebuildCharacterSheet({
        ...opening,
        characterId: characterSheetId("character:potion-holder"),
        build: { ...stocked, equipment: { ...stocked.equipment, loadout } },
      }),
    );
    const otherSheet = requireSuccess(
      rebuildCharacterSheet({
        ...opening,
        characterId: characterSheetId("character:potion-recipient"),
        build,
      }),
    );
    const session = battleSessionFromSheets({
      battleIdText: "battle:common-healing-potion",
      characters: [
        {
          sheet: actorSheet,
          combatantId: actorId,
          initiative: 20,
          unitLibrary,
        },
        {
          sheet: otherSheet,
          combatantId: otherId,
          initiative: 10,
          unitLibrary,
        },
      ],
      monsters: [],
    });
    const unconsumedActor = requireSuccess(
      settleCharacterSheetFromBattle({
        sheet: actorSheet,
        battleSession: session,
        combatantId: actorId,
        unitLibrary,
        statBlockCatalog,
      }),
    );
    expect(unconsumedActor.build.equipment).toEqual(actorSheet.build.equipment);
    const offer = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "consumeHeldHealingPotion",
    );
    if (offer === undefined)
      throw new Error("Expected one offered held potion.");
    const { subject } = offer;
    expect(subject).toMatchObject({ instanceId: second.instanceId });
    const recipient = onlyPendingHole(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: [] },
      }),
      "consumableHealingRecipient",
    );
    expect(recipient.hole).toMatchObject({
      choices: [actorId, otherId],
      administerRangeFeet: 5,
    });
    function answerRecipient(
      value: Extract<
        BattleFill,
        { kind: "consumableHealingRecipient" }
      >["value"],
    ) {
      return settleBattleRuntimeTransaction({
        session: recipient.pending.resolution.session,
        transaction: recipient.pending.transaction,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [
            {
              kind: "consumableHealingRecipient",
              holeId: recipient.hole.holeId,
              value,
            },
          ],
        },
      });
    }
    expect(
      answerRecipient({
        recipient: {
          kind: "administer",
          targetId: otherId,
          distanceFeet: movementFeet(6),
        },
        swallowed: true,
      }).tag,
    ).toBe("invalid");
    const roll = onlyPendingHole(
      answerRecipient({
        recipient:
          method === "drink"
            ? { kind: "drink" }
            : {
                kind: "administer",
                targetId: otherId,
                distanceFeet: movementFeet(5),
              },
        swallowed: true,
      }),
      "rolledDice",
    );
    const restoredRoll = requireSuccess(
      restoreBattleRuntimeContinuation(
        requireSuccess(
          retainBattleRuntimeContinuation(
            roll.pending.resolution.session,
            roll.pending.transaction,
          ),
        ),
      ),
    );
    function answerRoll(faces: readonly [number, ...number[]]) {
      return settleBattleRuntimeTransaction({
        session: restoredRoll.session,
        transaction: restoredRoll.transaction,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [
            {
              kind: "rolledDice",
              holeId: roll.hole.holeId,
              value: [
                {
                  results: [
                    DieRollResult(faces[0]),
                    ...faces.slice(1).map(DieRollResult),
                  ],
                },
              ],
            },
          ],
        },
      });
    }
    expect(answerRoll([1, 5]).tag).toBe("invalid");
    const resolved = answerRoll([1, 2]);
    if (resolved.tag !== "settled")
      throw new Error("Expected potion use to settle.");
    const snapshot = snapshotBattle(resolved.session.state);
    expect(snapshot.turn.bonusActionQuotaAvailable).toBe(false);
    expect(snapshot.turn.actionResources).toEqual(
      snapshotBattle(session.state).turn.actionResources,
    );
    expect(
      discoverBattleActs(resolved.session).some(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "consumeHeldHealingPotion",
      ),
    ).toBe(false);
    const retainedBattle = requireSuccess(
      retainBattleRuntimeContinuation(resolved.session, null),
    );
    const restoredBattle = requireSuccess(
      restoreBattleRuntimeContinuation(retainedBattle),
    );
    expect(
      settleBattleRuntimeTransaction({
        session: restoredBattle.session,
        transaction: restoredBattle.transaction,
        operation: { kind: "ordinarySubject", subject, fills: [] },
      }).tag,
    ).toBe("invalid");

    const finalizedActor = requireSuccess(
      settleCharacterSheetFromBattle({
        sheet: actorSheet,
        battleSession: restoredBattle.session,
        combatantId: actorId,
        unitLibrary,
        statBlockCatalog,
      }),
    );
    const finalizedOther = requireSuccess(
      settleCharacterSheetFromBattle({
        sheet: otherSheet,
        battleSession: restoredBattle.session,
        combatantId: otherId,
        unitLibrary,
        statBlockCatalog,
      }),
    );
    expect(characterSheetCurrentHp(finalizedActor)).toBe(
      method === "drink" ? 7 : 2,
    );
    expect(characterSheetCurrentHp(finalizedOther)).toBe(
      method === "drink" ? 2 : 7,
    );
    expect(finalizedActor.build.equipment.owned).toEqual([
      ...retained.equipment.owned,
      first,
    ]);
    expect(finalizedActor.build.equipment.loadout.heldItem).toBeUndefined();
    const restoredSheet = requireSuccess(
      parseCharacterSheet(
        JSON.parse(
          JSON.stringify(
            requireSuccess(
              retainCharacterSheet({
                sheet: finalizedActor,
                unitLibrary,
              }),
            ),
          ),
        ),
        unitLibrary,
        statBlockCatalog,
      ),
    );
    expect(restoredSheet.build.equipment).toEqual(
      finalizedActor.build.equipment,
    );
  },
);
