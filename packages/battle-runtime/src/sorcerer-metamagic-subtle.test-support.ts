// The Subtle Spell battle shared by the identity table and the route replay.
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { resourceCount } from "@dnd/shared/types";
import { SUBTLE_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import { type CharacterBattleMetamagicOptionFact } from "./character-battle-resources.ts";
import {
  falseLifeUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { damageRollFillWithGroups } from "./battle-runtime.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleReducerStartRouteEvent,
  type BattleReducerRouteEvent,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleRuntimeSession,
  type BattleSubject,
} from "./index.ts";

export type SubtleFalseLifeAct = AvailableBattleAct & {
  readonly subject: Extract<BattleSubject, { readonly tag: "actionSpell" }>;
};

export function subtleFalseLifeAct(
  session: BattleRuntimeSession,
): SubtleFalseLifeAct {
  const act = discoverBattleActs(session).find(
    (candidate): candidate is SubtleFalseLifeAct =>
      candidate.subject.tag === "actionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        falseLifeUnitId &&
      battleActSpellPresentation(candidate)?.invocation.procedure ===
        "scalarBuff" &&
      candidate.subject.metamagic?.some(
        (selection) => selection.effectKind === SUBTLE_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Subtle False Life spell act.");
  }
  return act;
}

export function subtleFalseLifeBattle(input: {
  readonly sorceryPoints: number;
}): BattleRuntimeSession {
  const spell = spellRecord(falseLifeUnitId);
  return spellBattle({
    preparedSpells: [spell],
    casterClassLevels: [{ className: "sorcerer", level: 2 }],
    casterResources: [
      {
        unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
        pointsRemaining: resourceCount(input.sorceryPoints),
      },
    ],
    casterMetamagic: {
      sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
      spellUseLimit: "one_per_spell_unless_option_allows_stacking",
      knownOptions: [subtleMetamagicOption()],
    },
  });
}

export function subtleMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: SUBTLE_METAMAGIC_EFFECT_KIND,
    stackingMode: "one_per_spell",
    sorceryPointCost: resourceCount(1),
  };
}

export function observeSubtleFalseLifeRoute(): readonly BattleReducerRouteEvent[] {
  const state = subtleFalseLifeBattle({ sorceryPoints: 2 });
  const act = subtleFalseLifeAct(state);
  const rollHole = requireHole(act.initialHoles, "rolledDice");
  const resolved = resolveBattleSubject({
    state: state.state,
    subject: act.subject,
    fills: [damageRollFillWithGroups(rollHole, [[4, 3]])],
  });
  if (resolved.tag !== "resolved") {
    throw new Error(
      `Expected Subtle False Life route replay to resolve, got ${resolved.tag}.`,
    );
  }
  return [
    battleReducerStartRouteEvent(),
    ...(act.routeEvents ?? []),
    ...(resolved.routeEvents ?? []),
  ];
}
