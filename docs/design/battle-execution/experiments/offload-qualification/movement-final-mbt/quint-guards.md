# Quint inventory and closure checks

`check:mbt-driver-closure` rejected the unopposed Ready Movement
model's import of the ordinary Move MBT model. That imported module
declares `var` and `action`, which the driver import check disallows.
The rejection was the first failure of the batch. It identifies a
dependency between two MBT models and leaves the separately recorded
53 replay results intact. [ARM guard log](quint-guards-arm.log) ·
[Runtime replays](README.md)

| Command                         | Exit | Observation                                                                                                                                                            |
| ------------------------------- | ---: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check:qnt-inventory`      |    0 | All 1,090 Quint files were reachable from executable roots.                                                                                                            |
| `pnpm check:mbt-driver-closure` |    1 | The checker self-test passed, then the import from `battle-runtime-ready-movement-unopposed.mbt.qnt` to `battle-runtime-ordinary-move-spike-ray.mbt.qnt` was rejected. |
| `pnpm check:qnt-proof-closure`  |    0 | The proof closure check and its self-test passed.                                                                                                                      |

The dedicated ARM checkout started and ended clean at
`e04b43de28e2e031ece5e3f1a43280ca0b15a24b`, tree
`b2463575679eca9f573af5e4ab6ab10ddd6df86b`. It ran Node 24.22.3
and pnpm 10.29.3. One normal broad workspace lock covered all
three commands. The batch ran the independent proof closure
check after the driver closure failure and returned exit 1.
