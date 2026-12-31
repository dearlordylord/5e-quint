# Final MCP run interrupted for server shutdown

Full MCP typecheck and the continuation descriptor byte check succeeded on
`e04b43de28e2e031ece5e3f1a43280ca0b15a24b`, tree
`b2463575679eca9f573af5e4ab6ab10ddd6df86b`. The codec check counted
13,780 descriptors, 65 refinements and 2,390,815 bytes. Vitest then started
the nine-file, 40-case public set. [ARM output](arm.log)

At the operator's shutdown instruction the coordinator received TERM.
The last recorded activity was the regular and ChatGPT cold Ready Ray
admission diagnostics in `selected-ray-public-admission.test.ts`.
There is no completed file or test summary, and the log records no
behavioral assertion failure. The native process supervisor reported an
unclean stop and returned 70. This is an incomplete MCP run. The earlier
ordinary Move results remain documented [for both public surfaces](../combined-8dd/README.md)
and [for the separate Core miss control](../core-miss-5130/README.md).

The before and after reports agree on commit, tree, ordinary Move test blob
`c920be6de89a2c0f930446dddc6b19432146771e` and continuation descriptor
blob `671d02c796726f680a1af89487ef2625cb118d0c`. ARM used Node
`v24.22.3`, pnpm `10.29.3`, architecture `aarch64`, and Vitest
`4.1.11`. The runner pulled results back and the local checkout was clean.
The exact selection, lock and flags are in [the command](command.sh).
