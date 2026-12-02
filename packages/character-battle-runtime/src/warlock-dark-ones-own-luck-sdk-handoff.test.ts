// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.d20-test-feature-die
// KERNEL-COVERAGE: parity-witness BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay GH695-DARK-ONES-OWN-LUCK warlock_dark_ones_own_luck
// UNIT-IDENTITY-REPLAY: GH695-DARK-ONES-OWN-LUCK warlock_dark_ones_own_luck doOfferD20TestFeatureDie
import { defineSelectedIdentityReplayWitness } from "../../battle-runtime/src/selected-identity-witness.test-support.ts";
import { unitId } from "@dnd/shared/game-facts";
import {
  combatantId,
  D20_TEST_FEATURE_DIE_EFFECT_KIND,
  resolveBattleSubject,
  type BattleHole,
  type BattleSavingThrowOutcome,
} from "@dnd/battle-runtime";
import {
  classUnitId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import { completeSupportedProgressionDraft } from "@dnd/character-creation-runtime/test-support";
import { DieRollResult } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  areaSavingThrowOutcomeFill,
  battleSessionFromSheets,
  characterResources,
  characterSheet,
  levelFiveWizardBuild,
  requireCharacterCombatant,
  requireHole,
  requireHoleFromList,
  spellSlotActForProcedure,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const wizardId = combatantId("wizard-5");
const warlockId = combatantId("warlock");

const warlockClass = classUnitId(unitId("class_warlock"));

/**
 * A real-catalog Warlock at `level` (5 or 6), whose only SRD patron is the
 * Fiend: Dark One's Own Luck comes at 6.
 */
function warlockBuild(level: 5 | 6) {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:warlock-${level}`,
    unitLibrary,
    progression: {
      startingClass: warlockClass,
      advancements: Array.from({ length: level - 1 }, () => ({
        classUnitId: warlockClass,
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
      })),
    },
    standardArrayAssignment: {
      str: 8,
      dex: 13,
      con: 14,
      int: 10,
      wis: 12,
      cha: 15,
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready")
    throw new Error(`Warlock creation: ${result.tag}`);
  return result.build;
}

/** A Wizard 5 casts Burning Hands with a Warlock at `level` in the cone. */
function warlockUnderBurningHands(level: 5 | 6) {
  const session = battleSessionFromSheets({
    battleIdText: `battle:warlock-${level}-own-luck`,
    characters: [
      characterSheet({
        characterIdText: "character:wizard-5",
        combatantId: wizardId,
        build: levelFiveWizardBuild({ preparedSpells: [] }),
        initiative: 20,
      }),
      characterSheet({
        characterIdText: `character:warlock-${level}`,
        combatantId: warlockId,
        build: warlockBuild(level),
        initiative: 10,
      }),
    ],
    monsters: [],
  });
  const act = spellSlotActForProcedure(
    session,
    "burning_hands",
    1,
    "saveGatedDamage",
  );
  return {
    session,
    act,
    save: requireHoleFromList(act.initialHoles, "savingThrowOutcome"),
  };
}

function warlockSave(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcome: Omit<
    Extract<BattleSavingThrowOutcome, { readonly withoutRoll?: never }>,
    "targetId"
  >,
) {
  return areaSavingThrowOutcomeFill(hole, wizardId, [
    { targetId: warlockId, ...outcome },
  ]);
}

const failedSave = {
  succeeded: false,
  d20TestRoll: { tag: "single", naturalD20: DieRollResult(4) },
} as const;

const succeededSave = {
  succeeded: true,
  d20TestRoll: { tag: "single", naturalD20: DieRollResult(17) },
} as const;

function savedHole(
  level: 5 | 6,
  outcome: typeof failedSave | typeof succeededSave,
) {
  const { session, act, save } = warlockUnderBurningHands(level);
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [warlockSave(save, outcome)],
  });
}

function failedSaveHole(level: 5 | 6) {
  return savedHole(level, failedSave);
}

/** The Warlock's Dark One's Own Luck resource in `state`, found by its ownership. */
function ownLuckResource(
  session: ReturnType<typeof warlockUnderBurningHands>["session"],
  state: ReturnType<typeof warlockUnderBurningHands>["session"]["state"],
) {
  const ownership = session.context.characters
    .get(warlockId)
    ?.resourceOwnership.find(
      (candidate) => candidate.unit.id === "warlock_dark_ones_own_luck",
    );
  return characterResources(requireCharacterCombatant(state, warlockId)).find(
    (resource) => resource.resourcePoolRef === ownership?.resourcePoolRef,
  );
}

describe("Warlock Dark One's Own Luck real-catalog SDK handoff", () => {
  test("a Fiend Warlock 6 who fails a Burning Hands save is offered the d10, and taking it spends a use", () => {
    const { session, act, save } = warlockUnderBurningHands(6);
    const offered = requireHole(failedSaveHole(6), "savingThrowOutcome");
    const procedureRef = offered.d20TestFeatureDice?.[0].procedureRef;
    if (procedureRef === undefined)
      throw new Error("Expected the offered feature procedure.");
    expect(offered).toMatchObject({
      d20TestFeatureDice: [
        {
          effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
          rollerId: warlockId,
          dieSize: 10,
        },
      ],
    });
    const saved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        warlockSave(save, {
          ...failedSave,
          d20TestAddedDice: [
            {
              kind: "addDie",
              effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
              procedureRef,
              dieRoll: DieRollResult(9),
              succeeded: true,
            },
          ],
        }),
      ],
    });
    requireHole(saved, "rolledDice");
    if (saved.tag !== "needsHoles") throw new Error("Expected rolledDice.");
    const before = ownLuckResource(session, session.state)?.usesRemaining;
    expect(before).toBeGreaterThanOrEqual(1);
    expect(ownLuckResource(session, saved.state)).toMatchObject({
      usesRemaining: (before ?? 0) - 1,
    });
  });

  test("a Fiend Warlock 6 who succeeds on the save is offered the d10 too", () => {
    expect(
      requireHole(savedHole(6, succeededSave), "savingThrowOutcome"),
    ).toMatchObject({
      d20TestFeatureDice: [{ rollerId: warlockId, dieSize: 10 }],
    });
  });

  test("a Warlock 5 has no Dark One's Own Luck to offer", () => {
    expect(requireHole(failedSaveHole(5), "rolledDice")).toBeDefined();
  });
});

defineSelectedIdentityReplayWitness({
  describeLabel: "Dark One's Own Luck selected identity replay",
  taskId: "GH695-DARK-ONES-OWN-LUCK",
  initialProjection: { selectedOffered: false, unselectedNotOffered: false },
  units: [
    {
      unitId: "warlock_dark_ones_own_luck",
      procedures: [
        {
          actionName: "doOfferD20TestFeatureDie",
          discover: () => {
            const selected = failedSaveHole(6);
            const unselected = failedSaveHole(5);
            return {
              selectedOffered:
                selected.tag === "needsHoles" &&
                requireHole(selected, "savingThrowOutcome")
                  .d20TestFeatureDice?.[0]?.dieSize === 10,
              unselectedNotOffered:
                unselected.tag === "needsHoles" &&
                requireHole(unselected, "rolledDice") !== undefined,
            };
          },
          projectionAfter: {
            selectedOffered: true,
            unselectedNotOffered: true,
          },
        },
      ],
    },
  ],
});
