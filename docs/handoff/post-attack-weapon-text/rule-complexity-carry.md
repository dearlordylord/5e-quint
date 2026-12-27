# Independent domain review: guard simplification

Verdict: ACCEPT the guard-only delta for the current typed subject union, with execution and readiness gates pending. I read the current CONTRIBUTING, repair patch, rationale and manifest, the actual wrapper and subject schemas. Base HEAD is `7b6252fdcbcbf6fc3bf53778e9be69e516a64608`.

Current SHA-256 values independently verified:

- `packages/battle-runtime/src/battle-act-composition.ts`: `f11492c9ab1d7a76a941af6ae84656122f07a784e137514ec6b396f097f61875`
- `packages/battle-runtime/src/post-attack-weapon-change-presentation.test.ts`: `c08ec78ff356a83384e1d2625c5da43b53f3cb15e069ff056185586b829b35d0`
- `packages/mcp/src/server.test.ts`: `bf022d0601bc5a246fe957bf1985f7b78a20a97e1ff1889c43b5b9a806c40d4c`
- `packages/mcp/src/end-user-vertical.acceptance.test.ts`: `654cd9d030f35caeca662e39224226958935c2d120fae4609ffde0e9e88fec77`
- `packages/mcp/src/attacks-in-a-turn-play.test.ts`: `0b6f9014fcb1fc25dde94567388953cd65f8b6ef88d1718d08e32368a79a9911`

Within `IntrinsicBattleSubject`, a defined `weaponChange` occurs on attack, grapple and shove action variants, and on the runtime commands `changeWeaponAfterAttack`, `releaseReadiedAction` and `releaseReadiedAttack`. Other grapple/shove variants mark it `Never`. The reordered guard allows the same action variants and `changeWeaponAfterAttack` as the prior reviewed guard; it still bypasses both readied releases and any absent or undefined change. The unchanged downstream name lookup preserves its explicit presentation issue. Phrase construction, physical custody, offered subjects, mechanics and geometry are unchanged. This conclusion is bounded to the current union; it is not a claim about arbitrary malformed objects or future subject variants.

The preceding candidate had runtime and MCP typecheck exit 0 and complexity exit 1 with complexity 9. The current repair has not yet been run through those owning checks; predicted complexity 8 is not a result. Earlier runtime causal children were 0/1/0, while their wrapper exited 90 due to an abbreviated JSON reporter message; those results were on the earlier reviewed bytes and do not constitute execution of this new guard. Consumer, public, full-menu, and applicable readiness checks remain pending. I ran no tests, compiler, installation or source edits; this review does not declare #1218, #220 or a PR ready.
