# Two admitted Moves with identical Spike damage

Test-only source `4c29e26b1a771e48b79e5650ef91807a8ab55b59` adds one recovery variant and zero mechanic sets or depth. Runtime implementation is unchanged. [Independent expectations](1349-native-application-independent-expectations.md) preceded review; [the diff](test.diff) retains the change.

Restore and decline keep 18 HP after the first crossing. A new offered Move with the same source, target, distance and dice reaches 14 HP. The selected shared Core Ray reaches 10 HP and Speed 20; End Turn passes to Druid. Separate spell holders maintain legal Concentration. Paths and trigger facts are supplied.

[Author execution](1349-native-spike-repeat-4c29-arm.log) and [independent server execution](1349-native-spike-independent-server.log) each pass one selected case with five neighboring cases filtered, on ARM, Node 24.22.3 and pnpm 10.29.3. [Independent review](1349-native-spike-independent-review.md) allows this bounded scenario.

The control sees 22 HP during private restore recomputation, substitutes 18, obtains 14 through the real damage application, and restore refuses the checkpoint mismatch. It detects this induced mismatch. It does not duplicate damage against accepted state or prove generic admission, renamed Spark, or an application ledger. Amount equals HP loss here. No new full typecheck, Quint MBT, MCP, Surface or production migration result follows.
