// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B6-CLASS-FEATURE-IDENTITY-BATCH-3 sorcerer_font_of_magic sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 sorcerer_font_of_magic doProjectSorcererFontAndMetamagic
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 sorcerer_metamagic doProjectSorcererFontAndMetamagic
import { describe, expect, it } from "vitest";
import {
  type ClassFeatureProjection,
  driverSchema,
  createClassFeatureProjectionDriver,
} from "./class-feature-projections.test-support.ts";

type ClassFeatureProjectionDriverAction = Exclude<
  keyof typeof driverSchema,
  "init"
>;

// The other projection fields are written by the test support, not read from
// the build.
function engineFacts({
  outcome: _outcome,
  replayIndex: _replayIndex,
  shortRestRefillsAll: _shortRestRefillsAll,
  sourceFactKind: _sourceFactKind,
  martialArtsDieSourceUnitId: _martialArtsDieSourceUnitId,
  martialArtsDieDice: _martialArtsDieDice,
  martialArtsDieSize: _martialArtsDieSize,
  monkLevelBonus: _monkLevelBonus,
  ...facts
}: ClassFeatureProjection) {
  return facts;
}

type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly ClassFeatureProjectionDriverAction[];
  readonly expected: ReturnType<typeof engineFacts>;
};

type SelectedUnitIdentityReplay = {
  readonly taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3";
  readonly unitId: "sorcerer_font_of_magic" | "sorcerer_metamagic";
  readonly actions: readonly ClassFeatureProjectionDriverAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const sorcererFontAndMetamagicProjection = {
  resourceUnitId: "sorcerer_font_of_magic",
  resourceKind: "point_pool",
  resourceMaximum: 2,
  longRestRefillsAll: true,
  linkedResourceUnitId: "sorcerer_font_of_magic",
  knownOptionCount: 2,
  spellUseLimit: "one_per_spell_unless_option_allows_stacking",
  metamagicOwnerClassLevel: 2,
  metamagicChoiceCount: 2,
  metamagicSelectionRepeatability: "unique",
  metamagicSorceryPointPoolId: "sorcery_points",
  firstMetamagicOptionId: "sorcerer_empowered_spell",
  firstMetamagicSorceryPointCost: 1,
  firstMetamagicStackingMode: "can_combine_with_different_metamagic",
  firstMetamagicEffectKind: "damage_dice_reroll",
  secondMetamagicOptionId: "sorcerer_heightened_spell",
  secondMetamagicSorceryPointCost: 2,
  secondMetamagicStackingMode: "one_per_spell",
  secondMetamagicEffectKind: "saving_throw_disadvantage",
} as const;

const selectedUnitIdentityReplays = [
  {
    taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3",
    unitId: "sorcerer_font_of_magic",
    actions: ["doProjectSorcererFontAndMetamagic"],
    sequences: [
      {
        name: "selected-sorcerer-font-projects-shared-point-pool",
        actions: ["doProjectSorcererFontAndMetamagic"],
        expected: sorcererFontAndMetamagicProjection,
      },
    ],
  },
  {
    taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3",
    unitId: "sorcerer_metamagic",
    actions: ["doProjectSorcererFontAndMetamagic"],
    sequences: [
      {
        name: "selected-sorcerer-metamagic-projects-option-facts",
        actions: ["doProjectSorcererFontAndMetamagic"],
        expected: sorcererFontAndMetamagicProjection,
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Creation class-feature selected Unit identities", () => {
  it("replays selected Unit identities deterministically", async () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions = new Set<ClassFeatureProjectionDriverAction>();

      for (const sequence of replay.sequences) {
        const driver = createClassFeatureProjectionDriver()();

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          const action = driver.actions[actionName];
          if (action === undefined) {
            throw new Error(
              `Missing Character Creation class-feature projection action ${actionName}.`,
            );
          }
          await action.handler({});
        }

        const runtime = driver.getState?.();
        if (runtime === undefined) {
          throw new Error(
            "Character Creation class-feature projection driver must expose getState.",
          );
        }
        expect(
          engineFacts(runtime),
          `${replay.unitId}:${sequence.name}`,
        ).toEqual(sequence.expected);
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});
