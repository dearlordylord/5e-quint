import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import {
  soundlessAreas,
  type SoundlessAreaEffect,
} from "./battle-reducer/soundless-area.ts";
import { BattleSpellEffectLevel } from "./battle-reducer/spells-effective-level.ts";
import { SUBTLE_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import { submitToBattle } from "./battle-play.test-support.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
} from "./battle-runtime.test-support.ts";
import type { BattleSoundlessAreaChoice } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { withState } from "./confusion.test-support.ts";
import { battleAreaId, type CombatantId } from "./identity.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleRuntimeTransactionResult,
  BattleState,
} from "./index.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  elapsedTimeTicks,
  requireCombatant,
  spellAct,
  spellCasterId,
  spellRecord,
} from "./unit-profile-admission.test-support.ts";
import { unitLibrary } from "./unit-profile-admission-catalog.test-support.ts";
import { advanceToActorNextTurnForTest } from "./spell-effect-fixture.test-support.ts";

export const silenceSpellId = "silence";
export const silenceAreaId = battleAreaId("soundless-area");

type SilenceChoice = Partial<BattleSoundlessAreaChoice>;
type SpellBattleInput = NonNullable<Parameters<typeof spellBattle>[0]>;

/** A caster of Silence, and of the other spells, with a target after it. */
export function silenceBattle(
  otherSpellIds: readonly string[] = [],
  input: SpellBattleInput = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [silenceSpellId, ...otherSpellIds].map((id) =>
      spellRecord(id),
    ),
    spellSlots: [
      { spellLevel: 1, count: 2 },
      { spellLevel: 2, count: 3 },
      { spellLevel: 3, count: 2 },
      { spellLevel: 8, count: 1 },
    ],
    ...input,
  });
}

/** A Sorcerer who knows Subtle Spell, with these Sorcery Points left. */
export function subtleSorcerer(sorceryPoints: number): SpellBattleInput {
  return {
    casterClassLevels: [{ className: "sorcerer", level: 5 }],
    casterResources: [
      {
        unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
        pointsRemaining: resourceCount(sorceryPoints),
      },
    ],
    casterMetamagic: {
      sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
      spellUseLimit: "one_per_spell_unless_option_allows_stacking",
      knownOptions: [
        {
          effectKind: SUBTLE_METAMAGIC_EFFECT_KIND,
          stackingMode: "one_per_spell",
          sorceryPointCost: resourceCount(1),
        },
      ],
    },
  };
}

export function sorceryPointsLeft(
  state: BattleState,
  sorcererId: CombatantId,
): number | undefined {
  const { origin } = requireCombatant(state, sorcererId);
  if (origin.kind !== "character") return undefined;
  return origin.resources.flatMap((resource) =>
    "pointsRemaining" in resource ? [Number(resource.pointsRemaining)] : [],
  )[0];
}

/** The battle at the next start of this creature's turn. */
export function atNextTurnOf(
  session: BattleRuntimeSession,
  creatureId: CombatantId,
): BattleRuntimeSession {
  return withState(
    session,
    advanceToActorNextTurnForTest(session.state, creatureId),
  );
}

export function silenceFill(
  session: BattleRuntimeSession,
  choice: SilenceChoice = {},
): { readonly subject: BattleSubject; readonly fill: BattleFill } {
  const act = spellAct({ session, spellId: silenceSpellId, slotLevel: 2 });
  return {
    subject: act.subject,
    fill: {
      kind: "spellAreaChoice",
      holeId: requireHole(act.initialHoles, "spellAreaChoice").holeId,
      value: {
        kind: "soundlessArea",
        areaId: silenceAreaId,
        insideIds: [],
        ...choice,
      },
    },
  };
}

export function castSilence(
  session: BattleRuntimeSession,
  choice: SilenceChoice = {},
) {
  const { subject, fill } = silenceFill(session, choice);
  return submitToBattle(session, null, {
    kind: "ordinarySubject",
    subject,
    fills: [fill],
  });
}

/** The act as the battle settled it, for an act that asks nothing more. */
export function requireSettled(
  result: BattleRuntimeTransactionResult,
): Extract<BattleRuntimeTransactionResult, { readonly tag: "settled" }> {
  if (result.tag !== "settled") {
    throw new Error(`Expected a settled act, got ${result.tag}.`);
  }
  return result;
}

/** The caster's next turn, with these creatures in the soundless area. */
export function withSilence(
  session: BattleRuntimeSession,
  insideIds: readonly CombatantId[],
): BattleRuntimeSession {
  const cast = requireSettled(castSilence(session, { insideIds }));
  return atNextTurnOf(cast.session, spellCasterId);
}

/** The battle with a soundless area from this creature around the others. */
export function silencedBy(
  state: BattleState,
  casterId: CombatantId,
  insideIds: readonly CombatantId[],
): BattleState {
  const sourceProcedureRef = battleProcedureExecutionRefForTest(silenceSpellId);
  return battleStateWithAllocatedEffectOccurrencesForTest({
    state: {
      ...state,
      combatants: new Map(state.combatants).set(casterId, {
        ...requireCombatant(state, casterId),
        concentration: { sourceProcedureRef, effectKind: "spellEffect" },
      }),
    },
    occurrences: [
      {
        kind: "activeEffect",
        ownerId: casterId,
        effect: {
          kind: "soundlessArea",
          sourceProcedureRef,
          sourceCombatantId: casterId,
          sourceSpellLevel: BattleSpellEffectLevel.make(2),
          areaId: silenceAreaId,
          insideIds,
          expiresAt: {
            kind: "concentration",
            combatantId: casterId,
            durationTicks: elapsedTimeTicks(100),
          },
        },
      },
    ],
  }).state;
}

/** The aura around its caster, with these other creatures in it. */
export const antimagicFieldFill = (
  { holeId }: Pick<BattleHole, "holeId">,
  nonOriginCombatantIds: readonly CombatantId[],
): BattleFill => ({
  kind: "spellAreaChoice",
  holeId,
  value: {
    kind: "magicSuppressionSelfEmanation",
    areaId: battleAreaId("antimagic-field"),
    auraMembership: {
      kind: "magicSuppressionEmanationMembership",
      originIncluded: true,
      nonOriginCombatantIds,
    },
    affectedOngoingSpellEffects: [],
  },
});

export function onlySilence(state: BattleState) {
  const [area, ...others] = soundlessAreas(state);
  if (area === undefined || others.length > 0) {
    throw new Error("Expected one soundless area.");
  }
  return area;
}

export function reportInside(
  session: BattleRuntimeSession,
  insideIds: readonly CombatantId[],
  fills: readonly BattleFill[] = [],
) {
  return reportInsideArea(
    session,
    onlySilence(session.state),
    insideIds,
    fills,
  );
}

export function reportInsideArea(
  session: BattleRuntimeSession,
  { effectRef, sourceCombatantId }: SoundlessAreaEffect,
  insideIds: readonly CombatantId[],
  fills: readonly BattleFill[] = [],
) {
  return submitToBattle(session, null, {
    kind: "ordinarySubject",
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(session.state),
      command: "reportSoundlessAreaOccupants",
      effectOwnerId: sourceCombatantId,
      effectRef,
      insideIds,
    },
    fills,
  });
}
