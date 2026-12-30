// An Evoker whose Sculpt Spells comes from its Surface record, beside an ally
// (`fighterId`) and two Skeletons unless a test names others.
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import {
  battleId,
  battleProcedureExecutionRefForSpellHoleForTest,
  characterSeed,
  fighterId,
  secondSkeletonId,
  skeletonCreatureInit,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { spellId, type CombatantId } from "./identity.ts";
import { discoverBattleActs, type ObserverSightSpatialFacts } from "./index.ts";

export const PROTECTED_CREATURES_LABEL =
  "Creatures the caster protects from the spell's save";

const EVOKER_CANTRIPS = ["acid_splash", "sacred_flame"] as const;
const EVOKER_SPELLS = [
  "burning_hands",
  "command",
  "faerie_fire",
  "gust_of_wind",
  "magic_missile",
] as const;
type EvokerSpell =
  | (typeof EVOKER_CANTRIPS)[number]
  | (typeof EVOKER_SPELLS)[number];
type EvokerSeed = Partial<Parameters<typeof characterSeed>[0]>;
type Combatants = Parameters<typeof startBattleSessionRight>[0]["combatants"];

/** The unit reference a Wizard 6 Evoker's Sculpt Spells puts on its caster. */
export function sculptSpellsUnitRef() {
  return supportedBattleUnitRef(
    unitLibrary.requireUnit("wizard_sculpt_spells"),
  );
}

export function evokerBattle(
  input: {
    readonly evoker?: EvokerSeed;
    readonly ally?: EvokerSeed;
    readonly enemies?: Combatants;
  } = {},
) {
  return startBattleSessionRight({
    battleId: battleId("sculpt-spells-runtime"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Evoker",
        initiative: 20,
        attack: null,
        classLevels: [{ className: "wizard", level: 6 }],
        characterUnitRefs: [sculptSpellsUnitRef()],
        spellcasting: wizardSpellcasting({
          cantrips: EVOKER_CANTRIPS.map((id) => spellRecord(id)),
          preparedSpells: EVOKER_SPELLS.map((id) => spellRecord(id)),
          spellSlots: [
            { spellLevel: 1, count: 2 },
            { spellLevel: 2, count: 1 },
          ],
        }),
        ...input.evoker,
      }),
      characterSeed({
        combatantId: fighterId,
        displayName: "Nearby Ally",
        initiative: 9,
        currentHp: 12,
        maxHp: 20,
        ...input.ally,
      }),
      ...(input.enemies ?? [
        skeletonCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: secondSkeletonId,
          statBlockName: "Second Skeleton",
          initiative: 8,
        }),
      ]),
    ],
  });
}

export type EvokerSession = ReturnType<typeof evokerBattle>;

/** The act that casts a spell with a slot, or a cantrip with none. */
export function castAct(
  session: EvokerSession,
  spell: EvokerSpell,
  slotLevel: number | null,
  withMetamagic = false,
) {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.mode.tag === "cast" &&
      (candidate.subject.metamagic !== undefined) === withMetamagic &&
      invocation?.spellId === spellId(spell) &&
      (invocation.tag === "spellSlot" ? Number(invocation.slotLevel) : null) ===
        slotLevel
    );
  });
  if (act === undefined) {
    throw new Error(`Expected a ${spell} cast at level ${slotLevel}.`);
  }
  return act;
}

export function protectedCreaturesHole(holes: readonly BattleHole[]) {
  const hole = holes.find(
    (candidate) => candidate.label === PROTECTED_CREATURES_LABEL,
  );
  if (hole?.kind !== "spellTargetList") {
    throw new Error("Expected the protected-creatures hole.");
  }
  return hole;
}

/** The table's word on sight, as a spellTarget entry carries it. */
function spellTargetSight(sight: ObserverSightSpatialFacts) {
  const { distanceFeet, cover, ...targetSightFacts } = sight;
  return { distanceFeet, cover, targetSightFacts };
}

/** Protects the creatures, with what the table says of the caster's sight. */
export function protectedCreaturesFill(
  hole: BattleHole,
  targetIds: readonly CombatantId[],
  sight?: ObserverSightSpatialFacts,
): Extract<BattleFill, { readonly kind: "spellTargetList" }> {
  return {
    kind: "spellTargetList",
    holeId: hole.holeId,
    value: { targetIds },
    // Careful Spell doesn't ask what the caster sees.
    spatialFacts:
      hole.kind === "spellTargetList" &&
      (hole.targetSightRequest ?? hole.spellTargetSpatialFactRequest) !==
        undefined
        ? targetIds.map((targetId) => ({
            kind: "spellTarget",
            casterId: wizardId,
            targetId,
            sourceProcedureRef:
              battleProcedureExecutionRefForSpellHoleForTest(hole),
            ...(sight === undefined ? {} : spellTargetSight(sight)),
          }))
        : [],
  };
}

/** The Hit Points a creature lost between two states. */
export function damageTaken(
  before: BattleState,
  after: BattleState,
  id: CombatantId,
): number {
  return (
    Number(before.combatants.get(id)?.hp) - Number(after.combatants.get(id)?.hp)
  );
}
