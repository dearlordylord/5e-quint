import type { BattleFillSchema } from "@dnd/battle-runtime";
import {
  battleId,
  combatantId,
  battleExecutionScopeOrdinal,
  battleCharacterExecutionScopeRef,
  battleAttackExecutionScopeRef,
  battleStatBlockExecutionScopeRef,
  battleProcedureExecutionRef,
} from "@dnd/battle-runtime";
import { NonNegativeInteger } from "@dnd/shared/types";
import type { FillCreationHolesArgsSchema } from "./character-creation-fill-tool-input.ts";

type CreationFillExample =
  (typeof FillCreationHolesArgsSchema.Encoded)["fills"][number];
type BattleFillExample = typeof BattleFillSchema.Encoded;
const exampleBattle = battleId("example:battle");
const exampleActor = combatantId("example:actor");
const characterProcedure = battleProcedureExecutionRef(
  battleCharacterExecutionScopeRef(
    exampleBattle,
    exampleActor,
    battleExecutionScopeOrdinal(0),
  ),
  NonNegativeInteger(0),
);
const attackProcedure = battleProcedureExecutionRef(
  battleAttackExecutionScopeRef(
    exampleBattle,
    exampleActor,
    battleExecutionScopeOrdinal(0),
  ),
  NonNegativeInteger(0),
);
const statBlockProcedure = battleProcedureExecutionRef(
  battleStatBlockExecutionScopeRef(
    exampleBattle,
    exampleActor,
    battleExecutionScopeOrdinal(0),
  ),
  NonNegativeInteger(0),
);

export const workflowInputExamples = {
  choiceFill: JSON.stringify({
    kind: "choice",
    holeId: "cc:draft:draft.background",
    optionIds: ["background_soldier"],
  } satisfies Extract<CreationFillExample, { readonly kind: "choice" }>),
  progressionFill: JSON.stringify({
    kind: "progression",
    holeId: "cc:draft:draft.progression.initial",
    classPath: ["class_fighter", "class_fighter"],
  } satisfies Extract<CreationFillExample, { readonly kind: "progression" }>),
  abilityScoresFill: JSON.stringify({
    kind: "abilityScores",
    holeId: "cc:draft:draft.abilityScoreGeneration",
    method: "standardArray",
    value: {
      str: 15,
      dex: 14,
      con: 13,
      int: 8,
      wis: 10,
      cha: 12,
    },
  } satisfies Extract<CreationFillExample, { readonly kind: "abilityScores" }>),
  characterAttackTargetChoiceFill: JSON.stringify({
    kind: "targetChoice",
    holeId: "example:target",
    value: "example:target-combatant",
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId: "example:actor",
        targetId: "example:target-combatant",
        procedureRef: attackProcedure,
        attackAbility: "str",
        attackDamageType: "slashing",
        distanceFeet: 5,
      },
    ],
  } satisfies Extract<BattleFillExample, { readonly kind: "targetChoice" }>),
  statBlockAttackTargetChoiceFill: JSON.stringify({
    kind: "targetChoice",
    holeId: "example:target",
    value: "example:target-combatant",
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId: "example:actor",
        targetId: "example:target-combatant",
        procedureRef: statBlockProcedure,
        statBlockDamageSelection: [
          {
            componentRef: {
              kind: "baseDamageComponent",
              ordinal: 1,
            },
            notation: "rolled",
          },
        ],
        distanceFeet: 5,
      },
    ],
  } satisfies Extract<BattleFillExample, { readonly kind: "targetChoice" }>),
  spellTargetAllocationFill: JSON.stringify({
    kind: "spellTargetAllocation",
    holeId: "example:spell-targets",
    value: {
      allocations: [
        {
          targetId: "example:target-combatant",
          count: 3,
        },
      ],
    },
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId: "example:actor",
        targetId: "example:target-combatant",
        sourceProcedureRef: characterProcedure,
        distanceFeet: 30,
      },
    ],
  } satisfies Extract<
    BattleFillExample,
    { readonly kind: "spellTargetAllocation" }
  >),
  attackRollFill: JSON.stringify({
    kind: "attackRoll",
    holeId:
      "copy from envelope.frontier.holes[] or envelope.frontier.acts[].initialHoles[]",
    value: {
      total: 16,
      d20TestRoll: {
        tag: "single",
        naturalD20: 14,
      },
    },
  } satisfies Extract<BattleFillExample, { readonly kind: "attackRoll" }>),
  savingThrowOutcomeFill: JSON.stringify({
    kind: "savingThrowOutcome",
    holeId:
      "copy from envelope.frontier.holes[] or envelope.frontier.acts[].initialHoles[]",
    value: {
      area: {
        originAnchorId: "table-supplied origin combatantId",
        affectedTargetIds: ["table-supplied affected combatantId"],
      },
      outcomes: [
        {
          targetId: "same affected combatantId",
          succeeded: false,
          d20TestRoll: {
            tag: "single",
            naturalD20: 6,
          },
        },
      ],
    },
  } satisfies Extract<
    BattleFillExample,
    { readonly kind: "savingThrowOutcome" }
  >),
  rolledDiceFill: JSON.stringify({
    kind: "rolledDice",
    holeId: "copy exact damage-result hole id",
    value: [
      {
        results: [5],
      },
    ],
  } satisfies Extract<BattleFillExample, { readonly kind: "rolledDice" }>),
};
