# Two setup failures, zero runner executions

The first attempt omitted the resource lock kind and exited 64 before any runner. The second attempt used an unbalanced shell quote and offload exited 2 before the lock or runners. Neither is a Core behavior result. Their original branch commits are `98593685facf26c6988c72283485a2b5e82a3deb` and `1897d3ce6f5c7bc389c208510130cdcf2cbc5ac0`. The latter historical directory name `qualified-node24` does not mean successful qualification. The later executable `run.sh` completed all four runners on `f8d7ddb9e9`.
