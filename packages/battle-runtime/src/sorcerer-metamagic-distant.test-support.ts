// The Distant Spell Light battle shared by the identity table and the route replay.
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { DISTANT_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import { type CharacterBattleMetamagicOptionFact } from "./character-battle-resources.ts";
import {
  battleReducerStartRouteEvent,
  type BattleReducerRouteEvent,
  type BattleRuntimeSession,
} from "./index.ts";
import {
  lightUnitId,
  spellCasterId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellDistantObjectLightTargetFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleObjectId,
  discoverBattleActs,
  movementFeet,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

export function distantObjectLightBattle(): BattleRuntimeSession {
  const spell = spellRecord(lightUnitId);
  return spellBattle({
    cantrips: [spell],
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
      knownOptions: [distantMetamagicOption()],
    },
  });
}

export function resolveDistantObjectLightSubject() {
  const state = distantObjectLightBattle();
  spellAct({ session: state, spellId: lightUnitId });
  const distantAct = discoverBattleActs(state).find(
    (candidate) =>
      candidate.subject.tag === "actionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        lightUnitId &&
      battleActSpellPresentation(candidate)?.invocation.procedure ===
        "objectLight" &&
      candidate.subject.metamagic?.some(
        (selection) => selection.effectKind === DISTANT_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (distantAct === undefined || distantAct.subject.tag !== "actionSpell") {
    throw new Error("Expected Distant Light spell act.");
  }
  const resolved = resolveBattleSubject({
    state: state.state,
    subject: distantAct.subject,
    fills: [
      spellDistantObjectLightTargetFill({
        hole: requireHole(distantAct.initialHoles, "objectTargetChoice"),
        objectId: battleObjectId("selected-identity-distant-light"),
        spellId: lightUnitId,
        casterId: spellCasterId,
        rangeFeet: movementFeet(30),
      }),
    ],
  });
  if (resolved.tag !== "resolved") {
    throw new Error(`Expected Distant Light to resolve, got ${resolved.tag}.`);
  }
  return { act: distantAct, ...resolved };
}

export function observeDistantObjectLightRoute(): readonly BattleReducerRouteEvent[] {
  const resolved = resolveDistantObjectLightSubject();
  return [
    battleReducerStartRouteEvent(),
    ...(resolved.act.routeEvents ?? []),
    ...(resolved.routeEvents ?? []),
  ];
}

function distantMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: DISTANT_METAMAGIC_EFFECT_KIND,
    stackingMode: "one_per_spell",
    sorceryPointCost: resourceCount(1),
  };
}
