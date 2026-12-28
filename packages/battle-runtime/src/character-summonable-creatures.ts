import { statBlockId } from "@dnd/shared/game-facts";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";

import type {
  SpellPresentationSource,
  SummonableCreaturePresentations,
} from "./battle-runtime-context.ts";
import type { SummonableCreatures } from "./character-battle-resource-execution.ts";
import {
  effectiveCharacterBattlePreparedSpells,
  type CharacterBattleSpellcastingState,
} from "./character-battle-resources.ts";
import type { CombatantId } from "./identity.ts";
import { mapReadonlyNonEmptyArray } from "./readonly-non-empty-array.ts";
import { admitStatBlockCombatantTemplate } from "./stat-block-combatant-admission.ts";
import type { BattleStatBlockExecutionSource } from "./stat-block-execution-state.ts";
import { spellPrintsItsCreature } from "./summonable-creature-mechanics.ts";
import { summonableCreatureProjections } from "./summonable-creature-projection.ts";

/**
 * Everything the character's summoning spells can bring into the battle, by
 * the casting that brings it: what the reducer needs, and what the table reads.
 */
export function characterSummonableCreatures(input: {
  readonly summonerId: CombatantId;
  readonly spells: readonly SpellPresentationSource[];
  readonly spellcasting: CharacterBattleSpellcastingState | undefined;
}): {
  readonly summonableCreatures: readonly SummonableCreatures[];
  readonly presentations: readonly SummonableCreaturePresentations[];
} {
  const summonable = input.spells.flatMap(({ procedureRef, invocation }) => {
    if (invocation.procedure !== "creatureSummoning") return [];
    const { spell, summoningCast } = invocation;
    const mechanics = authoredSpells(input.spellcasting).find(
      ({ id }) => id === spell.id,
    )?.mechanics;
    const projections =
      mechanics?.family === "spawned_creature" &&
      spellPrintsItsCreature(mechanics)
        ? summonableCreatureProjections(mechanics, summoningCast)
        : null;
    /* v8 ignore next 4 -- @preserve -- Internal invariant: the spell was admitted from this source, with each creature it prints. */
    if (projections === null)
      throw new Error(
        "A summoning spell prints creatures that battle can run.",
      );
    // The spell prints the Stat Block, so its id names both.
    return [{ procedureRef, id: statBlockId(spell.id), projections }];
  });
  return {
    summonableCreatures: summonable.map(
      ({ procedureRef, id, projections }) => ({
        procedureRef,
        templates: mapReadonlyNonEmptyArray(projections, ({ runtime }) =>
          combatantTemplate({ ...runtime, id }, input.summonerId),
        ),
      }),
    ),
    presentations: summonable.map(({ procedureRef, projections }) => ({
      procedureRef,
      creatures: mapReadonlyNonEmptyArray(
        projections,
        ({ presentation }) => presentation,
      ),
    })),
  };
}

function authoredSpells(
  spellcasting: CharacterBattleSpellcastingState | undefined,
): readonly SpellRecord[] {
  return spellcasting === undefined
    ? []
    : [
        ...effectiveCharacterBattlePreparedSpells(spellcasting),
        ...spellcasting.spellAccesses,
      ].map(({ spell }) => spell);
}

function combatantTemplate(
  statBlock: BattleStatBlockExecutionSource,
  summonerId: CombatantId,
) {
  const template = admitStatBlockCombatantTemplate(statBlock, summonerId);
  /* v8 ignore next 2 -- @preserve -- Internal invariant: the projection settles the creature type and every number, and gives no resources. */
  if (Result.isFailure(template))
    throw new Error("A summoned creature's Stat Block is ready for battle.");
  return template.success;
}
