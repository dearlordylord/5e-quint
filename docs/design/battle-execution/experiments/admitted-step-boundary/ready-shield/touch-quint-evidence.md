# Quint replay of Shield inside Ready Ray and Vampiric Touch

On Runtime `e4ae26e1a4c9d60fe96786b15defc03eb4c00d90`, one fixed Rust Quint
trace checked 13 transitions and 14 states including the initial state. The
new test files were the only changes on verification commit
`4ac8c203fd1494d3f701c3783a3a4e34c9028f25`. Full Battle Runtime package
typecheck and the MBT trace passed on the dedicated ARM host with Node 24.
The rules were frozen before inspecting candidate results. [SRD expectations](touch-quint-expectations.md)
· [Quint model](https://github.com/dearlordylord/5e-quint/blob/4ac8c203fd1494d3f701c3783a3a4e34c9028f25/packages/battle-runtime/battle-runtime-touch-ready-ray-shield.mbt.qnt)
· [Runtime driver](https://github.com/dearlordylord/5e-quint/blob/4ac8c203fd1494d3f701c3783a3a4e34c9028f25/packages/battle-runtime/src/touch-ready-ray-shield.mbt.test.ts)
· [ARM run](touch-quint-candidate-arm.log)

The level 5 Wizard landed the original Vampiric Touch before the level 1
Wizard took the offered Ready reaction. Runtime selected the shared Core Ray
of Frost. An accepted 10 on the Ray d20 totaled 14 against AC 10 and opened
one Shield choice funded by Magic Initiate (Wizard). The Touch wizard had
unused first-level slots and had already spent a third-level slot on this
turn. Saving and restoring at Shield required the selected Ray dependency.
Submitting the old Ray roll returned a refusal with Shield still waiting.
The driver took the session, token and frontier returned by the refusal and
used them to accept the offered Shield.

Shield raised AC to 15 against the same roll. The Ray dealt no damage, reduced
no Speed and asked for no Concentration save. The original Touch then asked
for its three Necrotic dice. The Bandit went from 11 to 5 HP, and the Touch
wizard went from 16 to 19 HP. Total spell slots spent were one third-level slot
for Touch and zero slots for either Reaction. The free Shield use and both
Reactions were spent. Touch Concentration survived, Shield stayed active,
and taking End Turn made the Bandit the active combatant.

## Prior Runtime control

The exact same two source files and seed reached the recovered Shield choice
on Runtime `5a9e4017eb59490611e0157c7b3c139d771e1a72`, verified on combined
commit `035bfccfb13aebed751fec6dc8575d8c672ef5a5`. Restoration and refusal
of the stale Ray roll matched Quint. At transition 11, submitting the free
Shield answer returned a defect with “The selected Core return failed final
settlement.” The older Runtime stopped before asking for Touch damage.
The comparison locates the difference at the return from the Shield and
Ray reactions to the original Touch. [Prior Runtime ARM run](touch-quint-prior-runtime-arm.log)

## Fixture and driver stops before the verified run

| Combined commit | First stop                                                                                                                             | Repair                                                                                                                   |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `2130216567`    | Stat block initialization required a literal size.                                                                                     | Chose Medium from the Bandit's two SRD sizes.                                                                            |
| `d8da846767`    | Test helper defaulted the level 1 Wizard to 12 current HP against maximum 8.                                                           | Set current HP to 8.                                                                                                     |
| `b18ea112b4`    | The driver tried to read an authored spell ID from a mechanical execution record after the Ray opened a reaction.                      | Read the actual offered procedure's spell and payment through Runtime's spell presentation.                              |
| `13f6102475`    | The no-dependency restore refused with different wording from the driver's assertion. The response with the dependency had yet to run. | Required refusal without the dependency and passed the dependency as the third restore argument for the actual recovery. |
| `60deeb43ce`    | Package typecheck required narrowing the class record before reading the Wizard spell list.                                            | Checked the Wizard class discriminator.                                                                                  |

The Quint model held the same expected values through these repairs. Its
source blob stayed `78595c32487ec41c64d6c0c477b440851b1fc661`. The final
driver blob is `7ab6458d0e63715293a2a73ffbc6038dbf70725f`.

## Reproduce

Run from the combined worktree on the dedicated verification host. The
driver requires the whole trace to pass. The model contains a single path
with fixed dice.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-mbt-lock.sh env \
  QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 \
  pnpm --filter @dnd/battle-runtime exec vitest run src/touch-ready-ray-shield.mbt.test.ts
'
```

The replay covers this one Ready trigger, one Shield payment, one accepted Ray
roll and one Touch cast. Recovery uses the Runtime continuation in the same
process. It provides evidence about this experimental Runtime route.
