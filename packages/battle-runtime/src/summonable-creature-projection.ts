import {
  abilityScore,
  abilityScoreToMod,
  Integer,
  NonNegativeInteger,
  PositiveInteger,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import {
  StatBlockProcedureOrdinalSchema,
  StatBlockProcedureResourceOrdinalSchema,
} from "@dnd/surface/surface/schema";
import type { StatBlockLiteralValue } from "@dnd/surface/surface/types";

import type { BattleStatBlockPresentationSource } from "./battle-runtime-context.ts";
import { optionalProperty } from "./optional-property.ts";
import { mapReadonlyNonEmptyArray } from "./readonly-non-empty-array.ts";
import type { SummoningCast } from "./procedure-execution/spell-execution-vocabulary.ts";
import {
  authoredTraitPresentations,
  runtimeStatBlockProjection,
} from "./stat-block-authored-projection.ts";
import type { BattleStatBlockExecutionSource } from "./stat-block-execution-state.ts";
import { supportedStatBlockTraitAttackRollModes } from "./statblock-action-execution-support.ts";
import {
  settledSummonableCreatures,
  type InlineCreatureMechanics,
  type SettledCreature,
} from "./summonable-creature-mechanics.ts";

/** One creature a casting can bring in, with every number of its Stat Block settled. */
export type SummonableCreatureProjection = {
  readonly runtime: Omit<BattleStatBlockExecutionSource, "id">;
  readonly presentation: BattleStatBlockPresentationSource;
};

/** What battle needs, and the table reads, of each creature the caster chooses from. */
export function summonableCreatureProjections(
  mechanics: InlineCreatureMechanics,
  cast: SummoningCast,
): ReadonlyNonEmptyArray<SummonableCreatureProjection> | null {
  const creatures = settledSummonableCreatures(mechanics, cast);
  return creatures === null
    ? null
    : mapReadonlyNonEmptyArray(creatures, (creature) =>
        summonableCreatureProjection(mechanics, cast, creature),
      );
}

function summonableCreatureProjection(
  mechanics: InlineCreatureMechanics,
  cast: SummoningCast,
  creature: SettledCreature,
): SummonableCreatureProjection {
  const { displayName, creatureType, traits, senses, bonusActions } = creature;
  const scores = creature.abilityScores;
  const abilityScores = {
    str: abilityScore(scores.str),
    dex: abilityScore(scores.dex),
    con: abilityScore(scores.con),
    int: abilityScore(scores.int),
    wis: abilityScore(scores.wis),
    cha: abilityScore(scores.cha),
  };
  const initiativeModifier = abilityScoreToMod(abilityScores.dex);
  const attackRollModes = supportedStatBlockTraitAttackRollModes(traits);
  const { multiattacks, attacks } = numberedActions(creature);
  return {
    runtime: {
      challengeRating: {
        kind: "none",
        proficiencyBonus: PositiveInteger(Number(cast.proficiencyBonus)),
      },
      statBlock: runtimeStatBlockProjection(
        {
          creatureType,
          ac: { value: positiveValue(creature.ac) },
          hp: positiveValue(creature.hp),
          abilityScores,
          initiative: {
            modifier: Integer(initiativeModifier),
            score: NonNegativeInteger(10 + initiativeModifier),
          },
          passivePerception: NonNegativeInteger(
            10 + abilityScoreToMod(abilityScores.wis),
          ),
          ...optionalProperty("traits", traits),
          ...(senses === undefined
            ? {}
            : {
                senses: mapReadonlyNonEmptyArray(
                  senses,
                  ({ kind, rangeFeet }) => ({
                    kind,
                    rangeFeet: PositiveInteger(rangeFeet),
                  }),
                ),
              }),
        },
        creature.size,
        creature.speeds,
      ),
      procedures: [
        ...multiattacks.map(({ procedureOrdinal, dispatches }) => ({
          kind: "multiattack" as const,
          section: "actions" as const,
          procedureOrdinal,
          dispatches,
          resourceRefs: [],
        })),
        ...attacks.map(({ procedureOrdinal, attack }) => ({
          kind: "attack" as const,
          section: "actions" as const,
          procedureOrdinal,
          attack,
          resourceRefs: [],
          ...optionalProperty("traitAttackRollModes", attackRollModes),
        })),
        ...bonusActions.map(({ effect, uses }, index) => ({
          kind: "bonusActionEffect" as const,
          section: "bonusActions" as const,
          procedureOrdinal: ordinalInSection(index),
          effect,
          resourceRefs: useResourceRefs(uses, index),
        })),
      ],
      // No rest ends within a battle, so a Long Rest is any other rest.
      resources: bonusActions
        .flatMap(({ uses }, index) => useResourceRefs(uses, index))
        .map((ordinal) => ({
          ordinal,
          ownership: "each" as const,
          limit: { kind: "recharge_after_rest" as const },
        })),
    },
    presentation: {
      displayName,
      communication: {
        kind:
          creature.languages === "caster_languages"
            ? "understands_caster_languages"
            : "none",
        ...optionalProperty("telepathy", telepathy(mechanics.control)),
      },
      traits: authoredTraitPresentations(traits ?? []),
      orderedProcedures: [
        ...multiattacks.map(({ procedureOrdinal, name }) => ({
          kind: "multiattack" as const,
          section: "actions" as const,
          procedureOrdinal,
          name,
          resourceRefs: [],
        })),
        ...attacks.map(({ procedureOrdinal, name }) => ({
          kind: "attack" as const,
          section: "actions" as const,
          procedureOrdinal,
          name,
          resourceRefs: [],
        })),
        ...bonusActions.map(({ name, uses }, index) => ({
          kind: "bonusActionEffect" as const,
          section: "bonusActions" as const,
          procedureOrdinal: ordinalInSection(index),
          name,
          resourceRefs: useResourceRefs(uses, index),
        })),
      ],
      spellPresentationSources: [],
    },
  };
}

function positiveValue({ kind, value }: StatBlockLiteralValue) {
  return { kind, value: PositiveInteger(value) };
}

function telepathy(control: InlineCreatureMechanics["control"]) {
  return control?.telepathy === undefined
    ? undefined
    : { rangeFeet: PositiveInteger(control.telepathy.rangeFeet) };
}

/** The creature's actions, numbered as printed: its Multiattack comes first. */
function numberedActions({ multiattacks, attacks }: SettledCreature) {
  const attackOrdinal = (index: number) =>
    ordinalInSection(multiattacks.length + index);
  return {
    multiattacks: multiattacks.map(({ name, dispatches }, index) => ({
      name,
      procedureOrdinal: ordinalInSection(index),
      dispatches: mapReadonlyNonEmptyArray(
        dispatches,
        ({ attackIndices, count }) => ({
          procedureOrdinals: mapReadonlyNonEmptyArray(
            attackIndices,
            attackOrdinal,
          ),
          count,
        }),
      ),
    })),
    attacks: attacks.map((attack, index) => ({
      ...attack,
      procedureOrdinal: attackOrdinal(index),
    })),
  };
}

/** Each section of a Stat Block numbers its own procedures. */
function ordinalInSection(index: number) {
  return StatBlockProcedureOrdinalSchema.make(PositiveInteger(index + 1));
}

/** A limited Bonus Action has a resource of its own, numbered like it. */
function useResourceRefs(
  uses: SettledCreature["bonusActions"][number]["uses"],
  index: number,
) {
  return uses === "atWill"
    ? []
    : [
        StatBlockProcedureResourceOrdinalSchema.make(
          PositiveInteger(index + 1),
        ),
      ];
}
