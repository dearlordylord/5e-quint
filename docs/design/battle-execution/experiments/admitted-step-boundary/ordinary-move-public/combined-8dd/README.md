# Ordinary Move resumes after a readied Core Ray on both MCP surfaces

Both public cases completed on Runtime `16f8064c717a400a7171bbb2b4b3e31bac8b0d14`
and the official continuation descriptor from
`5aa3d5b478ed2fc5155f5f8adecfca6c2df493c8`. The first Spike Growth damage
was published and offered the readied Ray. The producer process was killed at
the selected Ray attack question and a distinct process restored that same
question from SQLite. The unavailable Seeking Spell answer left the saved
continuation and operations unchanged. Correction through the returned answer
accepted natural 10, total 15, and the test supplied 3 Cold damage.
[ARM output](arm.log)

| Point in play                                          | Mover HP | Speed | Feet spent |
| ------------------------------------------------------ | -------: | ----: | ---------: |
| Before ordinary Move                                   |       20 |    30 |          0 |
| After Spike Growth and through restoration and refusal |       16 |    30 |         10 |
| After Ray and return to the original Move              |       13 |    20 |         10 |
| After a second offered Move inside Spike Growth        |        9 |    20 |         20 |

The Ray Wizard's Reaction was spent and the held spell and its Concentration
were gone. The Druid kept Concentration. The next offered End Turn advanced
initiative to the Druid, and End Battle published the mover's 9 HP to the
character sheet. The Druid used one level 2 slot. The Ray Wizard used no slot.
The Ray Wizard's stored Intelligence was 16 before the spell answers, and
the attack question verified +5. The mover had AC 13.

Snapshot `8dd89517cf046c2bc7b91844d03d50d116cac52d`, tree
`94d6066439978463e6e0551aba0a9d1a16efeb20`, test blob
`1bc8770132f712af8eef036db80df7aa19212748`. Earlier stops are preserved
[at target answer preparation](../combined-b5b6/README.md) and
[at attack bonus verification](../combined-a380/README.md). The first
pre-descriptor storage refusal remains on the original public driver branch
at `5e1e2af74d61bad0022f652abf83f2c6cff997b3`.
[Public test](https://github.com/dearlordylord/5e-quint/blob/8dd89517cf046c2bc7b91844d03d50d116cac52d/packages/mcp/src/ordinary-move-core-ray-public.test.ts)

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'git rev-parse HEAD && git rev-parse HEAD^{tree} && node --version && pnpm --version && uname -m && . scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/mcp exec vitest run src/ordinary-move-core-ray-public.test.ts --maxWorkers=1 --bail 1'
```

ARM `aarch64`, Node `v24.22.3`, pnpm `10.29.3`, Vitest `4.1.11`.
Exit 0, two cases passed. This execution covers one ordinary Move scene
on two surfaces.
