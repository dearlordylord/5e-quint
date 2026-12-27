import { type SimpleActionMap, type SimpleDriver } from "@firfi/quint-connect";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { it } from "vitest";
import { reducerRoutedMetamagicStateCheck } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  battleReducerStartRouteEvent,
  type BattleReducerRouteEvent,
} from "./index.ts";
import { observeDistantObjectLightRoute } from "./sorcerer-metamagic-distant.test-support.ts";
import { observeExtendedCreatureSizeIncreaseRoute } from "./sorcerer-metamagic-extended.test-support.ts";
import {
  carefulSorcererMetamagicBattle,
  empoweredSorcererMetamagicBattle,
  heightenedSorcererMetamagicBattle,
  observeCarefulCommandNoEffectRoute,
  observeCarefulSavingThrowProtectionRoute,
  observeEmpoweredRayOfFrostRoute,
  observeHeightenedStagedConditionRoute,
  observeQuickenedBurningHandsRoute,
  observeQuickenedEldritchBlastRoute,
  observeQuickenedRayOfFrostRoute,
  observeSeekingRayOfFrostRoute,
  observeTransmutedBurningHandsToPoisonRoute,
  observeTwinnedBlessRoute,
  seekingSorcererMetamagicBattle,
  sorcererMetamagicBattle,
  transmutedSorcererMetamagicBattle,
  twinnedSorcererMetamagicBattle,
} from "./sorcerer-metamagic-selected-identity.test-support.ts";
import { observeSubtleFalseLifeRoute } from "./sorcerer-metamagic-subtle.test-support.ts";

type Route = readonly BattleReducerRouteEvent[];
type MetamagicRouteReplay = {
  readonly casting: string;
  /** The spec's step, which allows only `action`. */
  readonly step: string;
  readonly action: string;
  readonly observeRoute: () => Route;
};

const metamagicRouteReplays: readonly MetamagicRouteReplay[] = [
  {
    casting: "Quickened Spell save-gated damage",
    step: "stepRouteQuickenedSaveGatedDamage",
    action: "doResolveQuickenedSaveGatedDamage",
    observeRoute: () =>
      observeQuickenedBurningHandsRoute(sorcererMetamagicBattle()),
  },
  {
    casting: "Quickened Spell attack",
    step: "stepRouteBonusActionCastingTime",
    action: "doRouteBonusActionCastingTime",
    observeRoute: () =>
      observeQuickenedRayOfFrostRoute(sorcererMetamagicBattle()),
  },
  {
    casting: "Quickened Spell attack sequence",
    step: "stepRouteBonusActionCastingTime",
    action: "doRouteBonusActionCastingTime",
    observeRoute: () =>
      observeQuickenedEldritchBlastRoute(sorcererMetamagicBattle()),
  },
  {
    casting: "Careful Spell save-gated damage",
    step: "stepRouteSavingThrowProtectionSaveGatedDamage",
    action: "doRouteSavingThrowProtectionSaveGatedDamage",
    observeRoute: () =>
      observeCarefulSavingThrowProtectionRoute(
        carefulSorcererMetamagicBattle(),
      ),
  },
  {
    casting: "Careful Command no-effect",
    step: "stepRouteSavingThrowProtectionNoEffect",
    action: "doRouteSavingThrowProtectionNoEffect",
    observeRoute: () =>
      observeCarefulCommandNoEffectRoute(carefulSorcererMetamagicBattle()),
  },
  {
    casting: "Heightened Spell saving-throw roll-mode",
    step: "stepRouteSavingThrowRollMode",
    action: "doRouteSavingThrowRollMode",
    observeRoute: () =>
      observeHeightenedStagedConditionRoute(
        heightenedSorcererMetamagicBattle(),
      ),
  },
  {
    casting: "Transmuted Spell damage-type substitution",
    step: "stepRouteDamageTypeSubstitution",
    action: "doRouteDamageTypeSubstitution",
    observeRoute: () =>
      observeTransmutedBurningHandsToPoisonRoute(
        transmutedSorcererMetamagicBattle(),
      ),
  },
  {
    casting: "Twinned Spell effective-level",
    step: "stepRouteEffectiveSpellLevel",
    action: "doRouteEffectiveSpellLevel",
    observeRoute: () =>
      observeTwinnedBlessRoute(twinnedSorcererMetamagicBattle()),
  },
  {
    casting: "Distant Spell range-projection",
    step: "stepRouteSpellRangeProjection",
    action: "doRouteSpellRangeProjection",
    observeRoute: observeDistantObjectLightRoute,
  },
  {
    casting: "Extended Spell duration-projection",
    step: "stepRouteSpellDurationProjection",
    action: "doRouteSpellDurationProjection",
    observeRoute: observeExtendedCreatureSizeIncreaseRoute,
  },
  {
    casting: "Subtle Spell component-projection",
    step: "stepRouteSpellComponentProjection",
    action: "doRouteSpellComponentProjection",
    observeRoute: observeSubtleFalseLifeRoute,
  },
  {
    casting: "Seeking Spell missed-attack reroll",
    step: "stepRouteMissedSpellAttackReroll",
    action: "doRouteMissedSpellAttackReroll",
    observeRoute: () =>
      observeSeekingRayOfFrostRoute(seekingSorcererMetamagicBattle()),
  },
  {
    casting: "Empowered Spell damage-reroll",
    step: "stepRouteDamageDiceReroll",
    action: "doRouteDamageDiceReroll",
    observeRoute: () =>
      observeEmpoweredRayOfFrostRoute(empoweredSorcererMetamagicBattle()),
  },
];

it.each(metamagicRouteReplays)(
  "compares $casting public reducer route to copied qRoute",
  async (replay) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-sorcerer-metamagic.route.mbt.qnt",
      ),
      init: "init",
      step: replay.step,
      driver: () => metamagicRouteDriver(replay),
      maxSteps: 1,
      stateCheck: reducerRoutedMetamagicStateCheck,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);

function metamagicRouteDriver({
  action,
  observeRoute,
}: MetamagicRouteReplay): SimpleDriver<
  { readonly route: Route },
  SimpleActionMap
> {
  let route: Route = [];
  return {
    actions: {
      init: {
        picks: {},
        handler: () => {
          route = [battleReducerStartRouteEvent()];
        },
      },
      [action]: {
        picks: {},
        handler: () => {
          route = observeRoute();
        },
      },
    },
    getState: () => ({ route }),
  };
}
