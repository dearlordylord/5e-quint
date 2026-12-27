// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.class-feature-use-count-resource
// SRD 5.2.1 classes.md, Rage: "You can enter it as a Bonus Action if you
// aren't wearing Heavy armor." No battle is needed, so a Barbarian can spend a
// Rage at the table, and the next battle starts with the uses that are left.
import { describe, expect, it } from "vitest";
import { declineAttackDamageUsesAsync } from "../test-support/attack-damage-uses.ts";
import {
  attackRollFill,
  attackTargetFill,
  createAndFinalizeElfWizardTwo,
  createAndFinalizeOrcBarbarianOne,
  get,
  jsonObjectArrayAt,
  rolledDiceFill,
  type JsonObject,
} from "../test-support/mcp-acceptance-scenarios.ts";
import { SURFACES } from "./battle-surface-client.test-support.ts";
import {
  characterIdOf,
  tableOn,
} from "./created-character-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const BARBARIAN_DRAFT = "draft:limited-use-barbarian";
const WIZARD_DRAFT = "draft:limited-use-wizard";

function combatant(payload: JsonObject, combatantId: string) {
  return jsonObjectArrayAt(
    payload,
    "operation.result.envelope.checkpoint.combatants",
  ).find((candidate) => candidate.combatantId === combatantId);
}

function resultTag(payload: JsonObject) {
  return get(payload, "operation.result.result.tag");
}

describe.each(SURFACES)("a limited use on the %s surface", (surface) => {
  it("is spent outside a battle, and the next battle starts with what is left", async () => {
    const table = await tableOn(surface);
    try {
      await createAndFinalizeOrcBarbarianOne(table.client, BARBARIAN_DRAFT);
      await createAndFinalizeElfWizardTwo(table.client, WIZARD_DRAFT);

      // A level 1 Barbarian has 2 Rages; a third is refused.
      for (const expended of [1, 2]) {
        const spent = await table.spendLimitedUse(
          BARBARIAN_DRAFT,
          "barbarian_rage",
        );
        expect(spent.isError).toBe(false);
        expect(get(spent.payload, "operation.result")).toMatchObject({
          result: { tag: "limitedUseSpent", unitId: "barbarian_rage" },
          character: {
            resourceExpenditures: [
              { tag: "useCountResource", unitId: "barbarian_rage", expended },
            ],
          },
        });
      }
      const refused = await table.spendLimitedUse(
        BARBARIAN_DRAFT,
        "barbarian_rage",
      );
      expect(refused.isError).toBe(true);
      expect(get(refused.payload, "operation.result.details")).toMatchObject({
        code: "CHARACTER_SESSION_OPERATION_INVALID",
        operationKind: "spendLimitedUse",
        message: "Rage has no remaining uses.",
        recovery: { tag: "characterSessionUnchanged" },
      });

      // Adrenaline Rush grants Temporary Hit Points equal to the Proficiency
      // Bonus, which the sheet keeps.
      const rushed = await table.spendLimitedUse(
        BARBARIAN_DRAFT,
        "orc_adrenaline_rush",
      );
      expect(rushed.isError).toBe(false);
      expect(get(rushed.payload, "operation.result.character")).toMatchObject({
        hitPoints: { tempHp: 2 },
      });

      const started = await table.accepted("start_battle", {
        battleId: "battle:limited-use",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          {
            kind: "statBlock",
            statBlockId: "stat_block_goblin_warrior",
            combatantId: "goblin",
            initiative: 20,
            ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
            admissionSource: { kind: "encounterParticipant" },
          },
          {
            kind: "characterSession",
            characterId: characterIdOf(BARBARIAN_DRAFT),
            combatantId: "barbarian",
            initiative: 15,
            ammunitionStocks: [],
          },
          {
            kind: "characterSession",
            characterId: characterIdOf(WIZARD_DRAFT),
            combatantId: "wizard",
            initiative: 10,
            ammunitionStocks: [],
          },
        ],
      });
      // Rage, Adrenaline Rush and Relentless Endurance, in that order.
      const barbarian = combatant(started, "barbarian");
      expect(barbarian).toMatchObject({ tempHp: 2 });
      expect(
        jsonObjectArrayAt(barbarian ?? {}, "origin.resources").map(
          ({ usesRemaining }) => usesRemaining,
        ),
      ).toEqual([0, 1, 1]);

      // The Goblin hits the Wizard, who casts Shield as a Reaction.
      const scimitar = await table.openAct(
        "Take the Attack action with Scimitar (roll damage, roll damage).",
      );
      await scimitar.answer(attackTargetFill(scimitar.subject, "wizard"));
      const hit = await scimitar.answer(attackRollFill(14, 10));
      expect(get(hit, "operation.result.envelope.frontier.kind")).toBe(
        "interruptDecision",
      );
      const shielded = await table.castReactionSpell(hit, scimitar);
      expect(resultTag(shielded)).toBe("resolved");
      expect(combatant(shielded, "wizard")).toMatchObject({
        hp: 14,
        reactionAvailable: false,
      });
      await table.endTurn("goblin");

      // With no Rage left, the Barbarian is offered no Rage.
      const offered = jsonObjectArrayAt(
        await table.accepted("discover_battle_acts", {}),
        "operation.result.envelope.frontier.acts",
      ).map(({ summary }) => summary);
      expect(offered).not.toContain("Use Rage.");
      expect(offered).toContain("Dash as a Bonus Action.");

      // A target that is not in the battle is refused, and the same question
      // then takes a real one.
      const longsword = await table.openAct(
        "Take the Attack action with Longsword.",
      );
      const wrong = await longsword.send(
        attackTargetFill(longsword.subject, "nobody"),
      );
      expect(wrong.isError).toBe(false);
      expect(get(wrong.payload, "operation.result.result")).toEqual({
        tag: "invalid",
        reason: "invalidFill",
        message: "Attack target must be another combatant in this battle.",
      });
      expect(combatant(wrong.payload, "goblin")).toMatchObject({ hp: 10 });
      await longsword.answer(attackTargetFill(longsword.subject, "goblin"));
      const rolled = await declineAttackDamageUsesAsync(
        await longsword.answer(attackRollFill(18, 15)),
        (payload) => get(payload, "operation.result.envelope.frontier.holes"),
        (fill) => longsword.answer(fill),
      );
      const [damage] = jsonObjectArrayAt(
        rolled,
        "operation.result.envelope.frontier.holes",
      );
      await longsword.answer(rolledDiceFill(String(damage?.holeId), [[8]]));
      const slain = await longsword.answer({
        kind: "attackDamageDisposition",
        holeId: "battle:attack:damage-disposition",
        value: { kind: "ordinaryDamage" },
      });
      expect(resultTag(slain)).toBe("resolved");
      expect(combatant(slain, "goblin")).toMatchObject({ hp: 0 });

      // Shield lasts until the start of the Wizard's next turn.
      await table.endTurn("barbarian");
      await table.accepted("end_battle", {});

      const listed = await table.accepted("list_characters", {});
      expect(
        jsonObjectArrayAt(listed, "operation.result.characters").find(
          ({ characterId }) => characterId === characterIdOf(BARBARIAN_DRAFT),
        ),
      ).toMatchObject({
        hitPoints: { state: { tempHp: 2 } },
        resources: [
          { unitId: "barbarian_rage", count: 2, expended: 2 },
          { unitId: "orc_adrenaline_rush", count: 2, expended: 1 },
          { unitId: "orc_relentless_endurance", count: 1, expended: 0 },
        ],
      });
    } finally {
      await table.close();
    }
  }, 120_000);
});

playsGoOnRecord(import.meta.filename);
