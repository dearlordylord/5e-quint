// The Extended Spell Enlarge/Reduce battle shared by the identity table and the route replay.
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { EXTENDED_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import { type CharacterBattleMetamagicOptionFact } from "./character-battle-resources.ts";
import {
  battleReducerStartRouteEvent,
  type BattleReducerRouteEvent,
  type BattleRuntimeSession,
} from "./index.ts";
import {
  enlargeReduceUnitId,
  spellCasterId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { knownWillingSpellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  discoverBattleActs,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

export function extendedCreatureSizeBattle(): BattleRuntimeSession {
  const spell = spellRecord(enlargeReduceUnitId);
  return spellBattle({
    preparedSpells: [spell],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterClassLevels: [{ className: "sorcerer", level: 2 }],
    casterResources: [
      {
        unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
        pointsRemaining: resourceCount(2),
      },
    ],
    casterMetamagic: {
      sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
      spellUseLimit: "one_per_spell_unless_option_allows_stacking",
      knownOptions: [extendedMetamagicOption()],
    },
  });
}

export function resolveExtendedCreatureSizeIncreaseSubject() {
  const state = extendedCreatureSizeBattle();
  const extendedAct = discoverBattleActs(state).find(
    (candidate) =>
      candidate.subject.tag === "actionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        enlargeReduceUnitId &&
      battleActSpellPresentation(candidate)?.invocation.procedure ===
        "creatureSizeIncrease" &&
      candidate.subject.metamagic?.some(
        (selection) => selection.effectKind === EXTENDED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (extendedAct === undefined || extendedAct.subject.tag !== "actionSpell") {
    throw new Error("Expected Extended Enlarge/Reduce spell act.");
  }
  const resolved = resolveBattleSubject({
    state: state.state,
    subject: extendedAct.subject,
    fills: [
      knownWillingSpellTargetFill(
        requireHole(extendedAct.initialHoles, "targetChoice"),
        enlargeReduceUnitId,
        spellCasterId,
        spellCasterId,
      ),
    ],
  });
  if (resolved.tag !== "resolved") {
    throw new Error(
      `Expected Extended Enlarge/Reduce to resolve, got ${resolved.tag}.`,
    );
  }
  return { act: extendedAct, ...resolved };
}

export function observeExtendedCreatureSizeIncreaseRoute(): readonly BattleReducerRouteEvent[] {
  const resolved = resolveExtendedCreatureSizeIncreaseSubject();
  return [
    battleReducerStartRouteEvent(),
    ...(resolved.act.routeEvents ?? []),
    ...(resolved.routeEvents ?? []),
  ];
}

function extendedMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: EXTENDED_METAMAGIC_EFFECT_KIND,
    stackingMode: "one_per_spell",
    sorceryPointCost: resourceCount(1),
  };
}
