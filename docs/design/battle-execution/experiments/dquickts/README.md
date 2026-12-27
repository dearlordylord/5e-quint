# Can a nested call return after a process restart?

Run `./probe.sh` on Linux with curl, sha256sum, tar, GNU make and GCC.
It downloads and compiles a pinned [dquickts revision](https://github.com/stencil-hq/dquickts/tree/6a051e88d97c0c9fdeb8c204b97d14d641ccf557).
Review the script before running third-party code. It works in a temporary
directory, verifies the source archive checksum and removes the build on exit.
The temporary directory does not sandbox the build. The script checks both results internally and prints the two lines in [observed](observed).

The first process calls `cast("A")`, which calls `counter("B")`. Each increments
a shared counter once. The host pauses inside the second call, saves the VM
snapshot and exits. Two new processes load that same snapshot independently.

| Host response | What returns to the caller   | Output          |
| ------------- | ---------------------------- | --------------- |
| 0             | B can stop A                 | `A/countered/2` |
| 1             | B is blocked and A continues | `A/proceeds/2`  |

The output depends on both saved arguments and the counter. Each process uses
the same engine build and host functions. This probe checks a call returning
across process boundaries. It does not roll a save, implement a Reaction,
test external side effects or establish whether the VM fits Battle Runtime.
See the [full game scenario](../../README.md#nested-counterspell).
