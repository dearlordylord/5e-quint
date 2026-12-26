// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.metamagic-effective-level-extra-target
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.METAMAGIC_TWINNED_EFFECTIVE_LEVEL_EXTRA_TARGET
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3META-07-TWINNED-SPELL-UPCAST-TARGETING sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: L3META-07-TWINNED-SPELL-UPCAST-TARGETING sorcerer_metamagic doResolveTwinnedTargetCount
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";

import { sorcererMetamagicTwinnedSelectedIdentityReplay } from "./sorcerer-metamagic-twinned-selected-identity.replay-data.test-support.ts";

defineSelectedIdentityReplayWitness(
  sorcererMetamagicTwinnedSelectedIdentityReplay,
);
