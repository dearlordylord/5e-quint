# First Surface co-install check attempt

Source c70a08a63a41e41703543b36ec54a135298bde5e, tree 226607d60675a6e76f264f7e9c57f0c558dbe7ff, clean on remote. Node v24.22.3.

The broad lock exited 125 before typecheck. The original log is c70-offload.log. Remote evidence is at /srv/logs/1349-mushroom-coinstall-c70 and /srv/logs/1349-mushroom-coinstall-c70.tar.gz.

The parenthesis subshell used for log redirection retained the outer shell's dollar-dollar PID, which violated the lock script's direct-parent requirement. The standard invocation sources the owner function and calls it directly from the offload bash. The check sequence and lock stay the same.

Typecheck, Dhall preflight, both suites, complexity and circular checks are unrun. Both input orderings are unrun. Collision assertions compare locations independently of order within the single concrete insertion order they exercise.
